import crypto from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { passwordResetTokens, profiles, sessions } from '../db/schema.js';
import { getEnv } from '../env.js';
import { createSession, destroySession, requireAuth } from '../lib/auth.js';
import { generateToken, hashPassword, hashToken, verifyPassword } from '../lib/crypto.js';
import { sendPasswordResetOtpEmail } from '../lib/mailer.js';
import { buildCookie, clearCookie, getClientIp, HttpError, parseCookies, readJsonBody, sendJson, sendRedirect, } from '../lib/http.js';
import { checkRateLimit } from '../lib/rate-limit.js';
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes for OTP
const OAUTH_STATE_COOKIE = 'mws_oauth_state';
const OAUTH_STATE_TTL_SEC = 10 * 60; // 10 minutes
const OAUTH_CALLBACK_PATH = '/api/auth/google/callback';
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
const resetSchema = z.union([
    z.object({
        email: emailSchema,
        otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
        password: passwordSchema,
    }),
    z.object({
        token: z.string().trim().min(16).max(256),
        password: passwordSchema,
    }),
]);
const googleUserInfoSchema = z.object({
    email: emailSchema,
    email_verified: z.boolean().optional(),
    name: z.string().optional(),
});
function safeEqualString(a, b) {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length)
        return false;
    return crypto.timingSafeEqual(bufA, bufB);
}
function getGoogleOAuthSettings() {
    const env = getEnv();
    const frontendUrl = env.FRONTEND_URL.replace(/\/$/, '');
    const redirectUri = (env.GOOGLE_REDIRECT_URI || `http://localhost:${env.PORT}${OAUTH_CALLBACK_PATH}`).trim();
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return { configured: false, frontendUrl, redirectUri };
    }
    return {
        configured: true,
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        frontendUrl,
        redirectUri,
    };
}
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
            sendJson(res, 401, { error: 'Invalid email or password.' });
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
            .select({ id: profiles.id, fullName: profiles.fullName })
            .from(profiles)
            .where(eq(profiles.email, parsed.data.email))
            .limit(1);
        const user = rows[0];
        if (!user) {
            sendJson(res, 200, {
                message: 'If an account exists with this email, a 6-digit reset OTP has been sent.',
            });
            return true;
        }
        const now = new Date();
        await db
            .update(passwordResetTokens)
            .set({ usedAt: now })
            .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));
        const otp = crypto.randomInt(100000, 1000000).toString();
        await db.insert(passwordResetTokens).values({
            userId: user.id,
            tokenHash: hashToken(`${parsed.data.email}:${otp}`),
            expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        });
        await sendPasswordResetOtpEmail({
            to: parsed.data.email,
            otp,
            fullName: user.fullName,
        });
        sendJson(res, 200, {
            message: 'If an account exists with this email, a 6-digit reset OTP has been sent.',
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/auth/verify-reset-otp') {
        enforceLimit(req, 'auth:verify-otp', 15, 15 * 60 * 1000);
        const verifyOtpSchema = z.object({
            email: emailSchema,
            otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
        });
        const parsed = verifyOtpSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            sendJson(res, 400, { error: 'Incorrect code, please try again' });
            return true;
        }
        const emailLimit = checkRateLimit(`auth:verify-otp:email:${parsed.data.email}`, 5, 15 * 60 * 1000);
        if (!emailLimit.allowed) {
            throw new HttpError(429, 'Too many attempts. Please request a new code.', {
                'Retry-After': String(emailLimit.retryAfterSec),
            });
        }
        const db = getDb(false);
        const now = new Date();
        const tokenRows = await db
            .select({ id: passwordResetTokens.id })
            .from(passwordResetTokens)
            .where(and(eq(passwordResetTokens.tokenHash, hashToken(`${parsed.data.email}:${parsed.data.otp}`)), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, now)))
            .limit(1);
        if (!tokenRows[0]) {
            sendJson(res, 400, { error: 'Incorrect code, please try again' });
            return true;
        }
        sendJson(res, 200, { valid: true });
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
        const lookupHash = 'otp' in parsed.data
            ? hashToken(`${parsed.data.email}:${parsed.data.otp}`)
            : hashToken(parsed.data.token);
        const claimedRows = await db
            .update(passwordResetTokens)
            .set({ usedAt: now })
            .where(and(eq(passwordResetTokens.tokenHash, lookupHash), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, now)))
            .returning({
            id: passwordResetTokens.id,
            userId: passwordResetTokens.userId,
        });
        const resetRow = claimedRows[0];
        if (!resetRow) {
            sendJson(res, 400, { error: 'Invalid or expired OTP code' });
            return true;
        }
        const passwordHash = await hashPassword(parsed.data.password);
        await db
            .update(profiles)
            .set({ passwordHash })
            .where(eq(profiles.id, resetRow.userId));
        await db.delete(sessions).where(eq(sessions.userId, resetRow.userId));
        sendJson(res, 200, { ok: true });
        return true;
    }
    if (method === 'GET' && pathname === '/api/auth/google') {
        enforceLimit(req, 'auth:google', 20, 15 * 60 * 1000);
        const oauth = getGoogleOAuthSettings();
        if (!oauth.configured) {
            sendRedirect(res, `${oauth.frontendUrl}/login?error=google_not_configured`);
            return true;
        }
        const state = generateToken();
        const stateCookie = buildCookie(OAUTH_STATE_COOKIE, state, {
            maxAgeSec: OAUTH_STATE_TTL_SEC,
            path: OAUTH_CALLBACK_PATH,
        });
        const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        authUrl.searchParams.set('client_id', oauth.clientId);
        authUrl.searchParams.set('redirect_uri', oauth.redirectUri);
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('scope', 'openid email profile');
        authUrl.searchParams.set('state', state);
        authUrl.searchParams.set('prompt', 'select_account');
        sendRedirect(res, authUrl.toString(), { 'Set-Cookie': stateCookie });
        return true;
    }
    if (method === 'GET' && pathname === OAUTH_CALLBACK_PATH) {
        enforceLimit(req, 'auth:google:callback', 20, 15 * 60 * 1000);
        const oauth = getGoogleOAuthSettings();
        const clearStateCookie = clearCookie(OAUTH_STATE_COOKIE, OAUTH_CALLBACK_PATH);
        const failRedirect = (reason) => {
            sendRedirect(res, `${oauth.frontendUrl}/login?error=${encodeURIComponent(reason)}`, {
                'Set-Cookie': clearStateCookie,
            });
        };
        if (!oauth.configured) {
            failRedirect('google_not_configured');
            return true;
        }
        const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        if (requestUrl.searchParams.get('error')) {
            failRedirect('google_cancelled');
            return true;
        }
        const code = requestUrl.searchParams.get('code') || '';
        const state = requestUrl.searchParams.get('state') || '';
        const cookieState = parseCookies(req.headers.cookie)[OAUTH_STATE_COOKIE] || '';
        if (!code || !state || !cookieState || !safeEqualString(state, cookieState)) {
            failRedirect('google_state_mismatch');
            return true;
        }
        try {
            const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    code,
                    client_id: oauth.clientId,
                    client_secret: oauth.clientSecret,
                    redirect_uri: oauth.redirectUri,
                    grant_type: 'authorization_code',
                }),
                signal: AbortSignal.timeout(10_000),
            });
            if (!tokenRes.ok) {
                console.error('[auth:google] Token exchange failed with status', tokenRes.status);
                failRedirect('google_auth_failed');
                return true;
            }
            const tokenJson = (await tokenRes.json());
            const accessToken = typeof tokenJson.access_token === 'string' ? tokenJson.access_token : '';
            if (!accessToken) {
                failRedirect('google_auth_failed');
                return true;
            }
            const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
                headers: { Authorization: `Bearer ${accessToken}` },
                signal: AbortSignal.timeout(10_000),
            });
            if (!userInfoRes.ok) {
                console.error('[auth:google] Userinfo fetch failed with status', userInfoRes.status);
                failRedirect('google_auth_failed');
                return true;
            }
            const parsedInfo = googleUserInfoSchema.safeParse(await userInfoRes.json());
            if (!parsedInfo.success || parsedInfo.data.email_verified !== true) {
                failRedirect('google_email_unverified');
                return true;
            }
            const db = getDb(false);
            const existingRows = await db
                .select({ id: profiles.id })
                .from(profiles)
                .where(eq(profiles.email, parsedInfo.data.email))
                .limit(1);
            let userId;
            const now = new Date();
            if (existingRows[0]) {
                userId = existingRows[0].id;
                await db.update(profiles).set({ lastActiveAt: now }).where(eq(profiles.id, userId));
            }
            else {
                const fallbackName = parsedInfo.data.email.split('@')[0] || 'Student';
                const fullName = (parsedInfo.data.name?.trim() || fallbackName).slice(0, 120);
                const passwordHash = await hashPassword(generateToken());
                const inserted = await db
                    .insert(profiles)
                    .values({
                    email: parsedInfo.data.email,
                    fullName,
                    passwordHash,
                    role: 'student',
                    lastActiveAt: now,
                })
                    .returning({ id: profiles.id });
                const created = inserted[0];
                if (!created) {
                    failRedirect('google_auth_failed');
                    return true;
                }
                userId = created.id;
            }
            const { cookie } = await createSession(userId);
            sendRedirect(res, `${oauth.frontendUrl}/login`, {
                'Set-Cookie': [clearStateCookie, cookie],
            });
        }
        catch (err) {
            console.error('[auth:google] OAuth callback error:', err);
            failRedirect('google_auth_failed');
        }
        return true;
    }
    return false;
}
