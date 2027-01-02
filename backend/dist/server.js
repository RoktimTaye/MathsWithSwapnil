import { config } from 'dotenv';
config({ path: '.env.local' });
config();
import http from 'node:http';
import { sql } from 'drizzle-orm';
import { getDb } from './db/index.js';
import { getReleaseInfo } from './env.js';
import { startDiscordBot } from './lib/discord-messenger.js';
import { getCorsOrigin, HttpError, sendJson } from './lib/http.js';
import { handleAdminEnrollmentsRoute } from './routes/admin-enrollments.js';
import { handleAuthRoute } from './routes/auth.js';
import { handleContactRoute } from './routes/contact.js';
import { handleCoursesRoute } from './routes/courses.js';
import { handleMessagesRoute } from './routes/messages.js';
import { handleNotesRoute } from './routes/notes.js';
import { handlePaymentsRoute } from './routes/payments.js';
const PORT = Number(process.env.PORT || 4000);
const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    res.setHeader('Access-Control-Allow-Origin', getCorsOrigin(req));
    res.setHeader('Vary', 'Origin');
    if (method === 'OPTIONS') {
        sendJson(res, 204, null);
        return;
    }
    try {
        if ((method === 'GET' || method === 'HEAD') && url.pathname === '/api/health') {
            const startedAt = Date.now();
            try {
                const db = getDb(false);
                await db.execute(sql `SELECT 1`);
                sendJson(res, 200, {
                    status: 'ok',
                    db: 'connected',
                    latencyMs: Date.now() - startedAt,
                    timestamp: new Date().toISOString(),
                });
            }
            catch {
                sendJson(res, 503, {
                    status: 'error',
                    db: 'disconnected',
                    timestamp: new Date().toISOString(),
                });
            }
            return;
        }
        if (method === 'GET' && url.pathname === '/api/release') {
            sendJson(res, 200, getReleaseInfo());
            return;
        }
        if (await handleAdminEnrollmentsRoute(req, res, method, url.pathname))
            return;
        if (await handleAuthRoute(req, res, method, url.pathname))
            return;
        if (await handleContactRoute(req, res, method, url.pathname))
            return;
        if (await handleCoursesRoute(req, res, method, url.pathname))
            return;
        if (await handleMessagesRoute(req, res, method, url.pathname))
            return;
        if (await handleNotesRoute(req, res, method, url.pathname))
            return;
        if (await handlePaymentsRoute(req, res, method, url.pathname))
            return;
        sendJson(res, 404, { error: 'Not found' });
    }
    catch (err) {
        if (err instanceof HttpError) {
            sendJson(res, err.status, { error: err.message }, err.headers);
            return;
        }
        console.error('[server] Unhandled error:', err);
        sendJson(res, 500, { error: 'Internal server error' });
    }
});
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Maths With Swapnil Backend listening on http://0.0.0.0:${PORT}`);
    void startDiscordBot();
});
for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(1), 10_000).unref();
    });
}
