import { and, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { passwordResetTokens, profiles, sessions } from '../db/schema.js';
import { createSession, destroySession, requireAuth } from '../lib/auth.js';
import { generateToken, hashPassword, hashToken, verifyPassword } from '../lib/crypto.js';
import { getClientIp, HttpError, readJsonBody, sendJson } from '../lib/http.js';
import { checkRateLimit } from '../lib/rate-limit.js';
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(8).max(128);
const registerSchema = z.object({
    email: emailSchema,
    fullName: z.string().trim().min(2).max(120),
    password: passwordSchema,
});
const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1).max(128),
});
const forgotSchema = z.object({
    email: emailSchema,
});
const resetSchema = z.object({
    token: z.string().trim().min(16).max(256),
    password: passwordSchema,
});
function enforceLimit(req, bucket, max, windowMs) {
    const result = checkRateLimit(`${bucket}:${getClientIp(req)}`, max, windowMs);
    if (!result.allowed) {
        throw new HttpError(429, 'Too many requests', {
            'Retry-After': String(result.retryAfterSec),
        });
    }
}
export async function handleAuthRoute(req, res, method, pathname) {
    if (method === 'POST' && pathname === '/api/auth/register') {
        enforceLimit(req, 'auth:register', 10, 15 * 60 * 1000);
        const parsed = registerSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            sendJson(res, 400, { error: 'Invalid input', details: parsed.error.issues });
            return true;
        }
        const db = getDb(false);
        const existing = await db
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.email, parsed.data.email))
            .limit(1);
        if (existing.length > 0) {
            sendJson(res, 409, { error: 'Email is already registered' });
            return true;
        }
        const passwordHash = await hashPassword(parsed.data.password);
        const inserted = await db
            .insert(profiles)
            .values({
            email: parsed.data.email,
            fullName: parsed.data.fullName,
            passwordHash,
            role: 'student',
        })
            .returning({
            id: profiles.id,
            email: profiles.email,
            fullName: profiles.fullName,
            role: profiles.role,
        });
        const user = inserted[0];
        if (!user)
            throw new HttpError(500, 'Failed to create account');
        const { cookie } = await createSession(user.id);
        sendJson(res, 201, { user }, { 'Set-Cookie': cookie });
        return true;
    }
    if (method === 'POST' && pathname === '/api/auth/login') {
        enforceLimit(req, 'auth:login', 10, 15 * 60 * 1000);
        const parsed = loginSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            sendJson(res, 400, { error: 'Invalid input' });
            return true;
        }
        const db = getDb(false);
        const rows = await db
            .select({
            id: profiles.id,
            email: profiles.email,
            fullName: profiles.fullName,
            role: profiles.role,
            passwordHash: profiles.passwordHash,
        })
            .from(profiles)
            .where(eq(profiles.email, parsed.data.email))
            .limit(1);
        const record = rows[0];
        if (!record || !(await verifyPassword(parsed.data.password, record.passwordHash))) {
            sendJson(res, 401, { error: 'Invalid email or password' });
            return true;
        }
        await db
            .update(profiles)
            .set({ lastActiveAt: new Date() })
            .where(eq(profiles.id, record.id));
        const { cookie } = await createSession(record.id);
        sendJson(res, 200, {
            user: {
                id: record.id,
                email: record.email,
                fullName: record.fullName,
                role: record.role,
            },
        }, { 'Set-Cookie': cookie });
        return true;
    }
    if (method === 'POST' && pathname === '/api/auth/logout') {
        const clearHeader = await destroySession(req);
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearHeader });
        return true;
    }
    if (method === 'GET' && pathname === '/api/auth/me') {
        const user = await requireAuth(req);
        sendJson(res, 200, { user });
        return true;
    }
    if (method === 'POST' && pathname === '/api/auth/forgot-password') {
        enforceLimit(req, 'auth:forgot', 5, 15 * 60 * 1000);
        const parsed = forgotSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            sendJson(res, 400, { error: 'Invalid email' });
            return true;
        }
        const db = getDb(false);
        const rows = await db
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.email, parsed.data.email))
            .limit(1);
        const user = rows[0];
        if (user) {
            const rawToken = generateToken();
            await db.insert(passwordResetTokens).values({
                userId: user.id,
                tokenHash: hashToken(rawToken),
                expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
            });
            if (process.env.NODE_ENV !== 'production') {
                console.log(`[dev] Password reset token for ${parsed.data.email}: ${rawToken}`);
            }
        }
        sendJson(res, 200, {
            message: 'If an account with that email exists, a reset link has been sent.',
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/auth/reset-password') {
        enforceLimit(req, 'auth:reset', 10, 15 * 60 * 1000);
        const parsed = resetSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            sendJson(res, 400, { error: 'Invalid input', details: parsed.error.issues });
            return true;
        }
        const db = getDb(false);
        const now = new Date();
        const tokenRows = await db
            .select({
            id: passwordResetTokens.id,
            userId: passwordResetTokens.userId,
        })
            .from(passwordResetTokens)
            .where(and(eq(passwordResetTokens.tokenHash, hashToken(parsed.data.token)), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, now)))
            .limit(1);
        const resetRow = tokenRows[0];
        if (!resetRow) {
            sendJson(res, 400, { error: 'Invalid or expired reset token' });
            return true;
        }
        const passwordHash = await hashPassword(parsed.data.password);
        await db
            .update(profiles)
            .set({ passwordHash })
            .where(eq(profiles.id, resetRow.userId));
        await db
            .update(passwordResetTokens)
            .set({ usedAt: now })
            .where(eq(passwordResetTokens.id, resetRow.id));
        await db.delete(sessions).where(eq(sessions.userId, resetRow.userId));
        sendJson(res, 200, { ok: true });
        return true;
    }
    return false;
}
