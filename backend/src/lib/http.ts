import type http from 'node:http';

const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const IS_PROD = process.env.NODE_ENV === 'production';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly headers?: Record<string, string>
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function getAllowedCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN || 'http://localhost:3000';
  const list = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return list.length > 0 ? list : ['http://localhost:3000'];
}

export function getCorsOrigin(req?: http.IncomingMessage): string {
  const allowed = getAllowedCorsOrigins();
  const reqOrigin = req?.headers.origin;
  if (typeof reqOrigin === 'string' && allowed.includes(reqOrigin)) {
    return reqOrigin;
  }
  return allowed[0] ?? 'http://localhost:3000';
}

export function sendJson(
  res: http.ServerResponse,
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string | string[]>
): void {
  const resolvedOrigin = res.getHeader('Access-Control-Allow-Origin');
  const headers: Record<string, string | string[]> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...(IS_PROD ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
    'Vary': 'Origin',
    'Access-Control-Allow-Origin':
      typeof resolvedOrigin === 'string' && resolvedOrigin.length > 0
        ? resolvedOrigin
        : getCorsOrigin(),
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...extraHeaders,
  };
  res.writeHead(status, headers);
  res.end(status === 204 ? undefined : JSON.stringify(body));
}

export function sendRedirect(
  res: http.ServerResponse,
  location: string,
  extraHeaders?: Record<string, string | string[]>
): void {
  const headers: Record<string, string | string[]> = {
    Location: location,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...(IS_PROD ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
    ...extraHeaders,
  };
  res.writeHead(302, headers);
  res.end();
}

export async function readRawBody(
  req: http.IncomingMessage,
  maxBytes: number = MAX_BODY_BYTES
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new HttpError(413, 'Request body too large');
    }
    chunks.push(buf);
  }

  return Buffer.concat(chunks);
}

export async function readJsonBody(
  req: http.IncomingMessage,
  maxBytes: number = MAX_BODY_BYTES
): Promise<unknown> {
  const raw = await readRawBody(req, maxBytes);
  if (raw.length === 0) return {};

  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

export function parseCookies(header?: string): Record<string, string> {
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function buildCookie(
  name: string,
  value: string,
  options: { maxAgeSec: number; path?: string }
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path ?? '/'}`,
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSec))}`,
    'HttpOnly',
    IS_PROD ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (IS_PROD) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(name: string, path: string = '/'): string {
  return buildCookie(name, '', { maxAgeSec: 0, path });
}

export function getClientIp(req: http.IncomingMessage): string {
  if (process.env.TRUST_PROXY === 'true') {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      const first = forwarded.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return req.socket.remoteAddress || 'unknown';
}
