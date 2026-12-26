import { config } from 'dotenv';
config({ path: '.env.local' });
config();
import http from 'node:http';
import { sql } from 'drizzle-orm';
import { getDb } from './db/index.js';
import { getReleaseInfo } from './env.js';
const PORT = Number(process.env.PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';
function sendJson(res, status, body) {
    const payload = JSON.stringify(body);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': CORS_ORIGIN,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end(payload);
}
const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (method === 'OPTIONS') {
        sendJson(res, 204, null);
        return;
    }
    if (method === 'GET' && url.pathname === '/api/health') {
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
    sendJson(res, 404, { error: 'Not found' });
});
server.listen(PORT, () => {
    console.log(`Maths With Swapnil Backend listening on http://localhost:${PORT}`);
});
