import crypto from 'node:crypto';
import type http from 'node:http';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { profiles } from '../db/schema.js';
import { getWpDb } from '../db/wp-index.js';
import { sessions } from '../db/wp-schema.js';
import { generateToken, hashToken } from './crypto.js';
import { buildCookie, clearCookie, HttpError, parseCookies } from './http.js';

export type UserRole = 'student' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export const SESSION_COOKIE_NAME = 'mws_session';
const DEFAULT_SESSION_TTL_DAYS = 7;

export function getSessionTtlSec(): number {
  const days = Number(process.env.SESSION_TTL_DAYS || DEFAULT_SESSION_TTL_DAYS);
  const safeDays = Number.isFinite(days) && days > 0 && days <= 30 ? days : DEFAULT_SESSION_TTL_DAYS;
  return safeDays * 24 * 60 * 60;
}

export async function createSession(userId: string): Promise<{ cookie: string }> {
  const wpDb = getWpDb();
  const rawToken = generateToken();
  const tokenHash = hashToken(rawToken);
  const ttlSec = getSessionTtlSec();
  const expiresAt = new Date(Date.now() + ttlSec * 1000);

  await wpDb.insert(sessions).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt,
  });

  return { cookie: buildCookie(SESSION_COOKIE_NAME, rawToken, { maxAgeSec: ttlSec }) };
}

export async function destroySession(req: http.IncomingMessage): Promise<string> {
  const rawToken = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
  if (rawToken) {
    const wpDb = getWpDb();
    await wpDb.delete(sessions).where(eq(sessions.tokenHash, hashToken(rawToken)));
  }
  return clearCookie(SESSION_COOKIE_NAME);
}

export async function getOptionalUser(req: http.IncomingMessage): Promise<AuthUser | null> {
  const rawToken = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const wpDb = getWpDb();
  const now = new Date();
  const sessionRows = await wpDb
    .select({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, hashToken(rawToken)), gt(sessions.expiresAt, now)))
    .limit(1);

  const session = sessionRows[0];
  if (!session) return null;

  const db = getDb(false);
  const rows = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      role: profiles.role,
    })
    .from(profiles)
    .where(eq(profiles.id, session.userId))
    .limit(1);

  const user = rows[0];
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role === 'admin' ? 'admin' : 'student',
  };
}

export async function requireAuth(req: http.IncomingMessage): Promise<AuthUser> {
  const user = await getOptionalUser(req);
  if (!user) {
    throw new HttpError(401, 'Authentication required');
  }
  return user;
}

export async function requireRole(
  req: http.IncomingMessage,
  allowed: UserRole | UserRole[]
): Promise<AuthUser> {
  const user = await requireAuth(req);
  const roles = Array.isArray(allowed) ? allowed : [allowed];
  if (!roles.includes(user.role)) {
    throw new HttpError(403, 'Forbidden');
  }
  return user;
}
