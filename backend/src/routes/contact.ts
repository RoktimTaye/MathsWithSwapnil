import type http from 'node:http';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { contactSubmissions } from '../db/schema.js';
import { getClientIp, HttpError, readJsonBody, sendJson } from '../lib/http.js';
import { checkRateLimit } from '../lib/rate-limit.js';

const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().min(3).max(254),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
});

export async function handleContactRoute(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  method: string,
  pathname: string
): Promise<boolean> {
  if (method !== 'POST' || pathname !== '/api/contact') return false;

  const ipAddress = getClientIp(req);
  const limit = checkRateLimit(`contact:${ipAddress}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    throw new HttpError(429, 'Too many requests', {
      'Retry-After': String(limit.retryAfterSec),
    });
  }

  const parsed = contactSchema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Invalid input', details: parsed.error.issues });
    return true;
  }

  const db = getDb(false);
  const inserted = await db
    .insert(contactSubmissions)
    .values({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      ipAddress,
    })
    .returning({
      id: contactSubmissions.id,
      createdAt: contactSubmissions.createdAt,
    });

  sendJson(res, 201, { submission: inserted[0] });
  return true;
}
