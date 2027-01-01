import crypto from 'node:crypto';
import { and, asc, eq, notInArray, notLike } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { auditLog, courseNotes, enrollments } from '../db/schema.js';
import { getEnv } from '../env.js';
import { requireAuth, requireRole } from '../lib/auth.js';
import { deleteDrivePdf, downloadDrivePdf, isDriveNotesConfigured, listDriveCoursePdfs, uploadPdfToCourseFolder, verifyFileInNotesFolder, } from '../lib/drive-notes.js';
import { getClientIp, HttpError, readRawBody, sendJson } from '../lib/http.js';
import { getPdfPageCount, renderWatermarkedPdfPage } from '../lib/pdf-render.js';
import { checkRateLimit } from '../lib/rate-limit.js';
import { listWpCourses } from '../lib/wordpress.js';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
const SYNC_TTL_MS = 60_000;
const PDF_CACHE_TTL_MS = 10 * 60_000;
const PDF_CACHE_MAX = 12;
const PAGE_CACHE_TTL_MS = 10 * 60_000;
const PAGE_CACHE_MAX = 60;
let lastDriveSyncAt = 0;
const pdfMemoryCache = new Map();
const verifiedDriveCache = new Map();
const renderedPageCache = new Map();
function parseCsvSet(raw) {
    if (!raw)
        return new Set();
    return new Set(raw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean));
}
function isGloballyApprovedForNotes(user) {
    if (user.role === 'admin')
        return true;
    const env = getEnv();
    const allowedEmails = parseCsvSet(env.NOTES_ALLOWED_EMAILS);
    const allowedDomains = parseCsvSet(env.NOTES_ALLOWED_DOMAINS);
    const email = user.email.trim().toLowerCase();
    const domain = email.split('@')[1] || '';
    return allowedEmails.has(email) || (domain.length > 0 && allowedDomains.has(domain));
}
async function getActiveEnrolledCourseSlugs(userId) {
    const db = getDb(false);
    const now = Date.now();
    const rows = await db
        .select({ courseId: enrollments.courseId, currentPeriodEnd: enrollments.currentPeriodEnd })
        .from(enrollments)
        .where(and(eq(enrollments.userId, userId), eq(enrollments.status, 'active')));
    const activeIds = new Set(rows
        .filter((r) => r.currentPeriodEnd && r.currentPeriodEnd.getTime() > now)
        .map((r) => r.courseId));
    if (activeIds.size === 0)
        return new Set();
    const wpCourses = await listWpCourses();
    const slugs = new Set();
    for (const c of wpCourses) {
        if (activeIds.has(c.id)) {
            slugs.add(c.slug.toLowerCase());
        }
    }
    return slugs;
}
async function assertNotesUserApproved(user, courseSlug) {
    if (isGloballyApprovedForNotes(user)) {
        return null; // unrestricted across configured notes folder
    }
    const enrolledSlugs = await getActiveEnrolledCourseSlugs(user.id);
    if (enrolledSlugs.size === 0) {
        throw new HttpError(403, 'Your account is not approved for Course Notes');
    }
    if (courseSlug && !enrolledSlugs.has(courseSlug.toLowerCase())) {
        throw new HttpError(403, 'Your account does not have access to this course note');
    }
    return enrolledSlugs;
}
async function syncDriveNotesIfDue(force = false) {
    if (!isDriveNotesConfigured())
        return;
    if (!force && Date.now() - lastDriveSyncAt < SYNC_TTL_MS)
        return;
    const entries = await listDriveCoursePdfs();
    const db = getDb(false);
    const now = new Date();
    for (const entry of entries) {
        await db
            .insert(courseNotes)
            .values({
            driveFileId: entry.driveFileId,
            courseSlug: entry.courseSlug,
            folderName: entry.folderName,
            title: entry.title,
            updatedAt: now,
        })
            .onConflictDoUpdate({
            target: courseNotes.driveFileId,
            set: {
                courseSlug: entry.courseSlug,
                folderName: entry.folderName,
                title: entry.title,
                updatedAt: now,
            },
        });
    }
    const activeDriveIds = entries.map((e) => e.driveFileId);
    if (activeDriveIds.length > 0) {
        await db
            .delete(courseNotes)
            .where(and(notLike(courseNotes.driveFileId, 'db:%'), notInArray(courseNotes.driveFileId, activeDriveIds)));
    }
    else {
        await db.delete(courseNotes).where(notLike(courseNotes.driveFileId, 'db:%'));
    }
    lastDriveSyncAt = Date.now();
}
async function isDriveFileVerified(driveFileId) {
    const now = Date.now();
    const exp = verifiedDriveCache.get(driveFileId);
    if (exp && exp > now)
        return true;
    const ok = await verifyFileInNotesFolder(driveFileId);
    if (ok) {
        verifiedDriveCache.set(driveFileId, now + PDF_CACHE_TTL_MS);
    }
    return ok;
}
async function getCachedPdfBytes(driveFileId) {
    const now = Date.now();
    const hit = pdfMemoryCache.get(driveFileId);
    if (hit && hit.expiresAt > now) {
        return hit.bytes;
    }
    const bytes = await downloadDrivePdf(driveFileId);
    if (pdfMemoryCache.size >= PDF_CACHE_MAX) {
        const oldestKey = pdfMemoryCache.keys().next().value;
        if (oldestKey)
            pdfMemoryCache.delete(oldestKey);
    }
    pdfMemoryCache.set(driveFileId, { bytes, expiresAt: now + PDF_CACHE_TTL_MS });
    return bytes;
}
export async function handleNotesRoute(req, res, method, pathname) {
    if (method === 'GET' && pathname === '/api/notes') {
        const user = await requireAuth(req);
        const limit = checkRateLimit(`notes:list:${user.id}:${getClientIp(req)}`, 40, 60_000);
        if (!limit.allowed) {
            throw new HttpError(429, 'Too many requests', {
                'Retry-After': String(limit.retryAfterSec),
            });
        }
        const enrolledSlugs = await assertNotesUserApproved(user);
        if (!isDriveNotesConfigured()) {
            sendJson(res, 503, { error: 'Course Notes storage is not configured on the server' });
            return true;
        }
        await syncDriveNotesIfDue();
        const db = getDb(false);
        const rows = await db
            .select({
            id: courseNotes.id,
            courseSlug: courseNotes.courseSlug,
            folderName: courseNotes.folderName,
            title: courseNotes.title,
            pageCount: courseNotes.pageCount,
            updatedAt: courseNotes.updatedAt,
        })
            .from(courseNotes)
            .orderBy(asc(courseNotes.folderName), asc(courseNotes.title));
        const visible = enrolledSlugs
            ? rows.filter((r) => enrolledSlugs.has(r.courseSlug.toLowerCase()))
            : rows;
        const folderMap = new Map();
        for (const item of visible) {
            const existing = folderMap.get(item.courseSlug);
            if (existing)
                existing.count += 1;
            else
                folderMap.set(item.courseSlug, { slug: item.courseSlug, name: item.folderName, count: 1 });
        }
        sendJson(res, 200, {
            folders: Array.from(folderMap.values()),
            notes: visible.map((r) => ({
                id: r.id,
                courseSlug: r.courseSlug,
                folderName: r.folderName,
                title: r.title,
                pageCount: r.pageCount,
                updatedAt: r.updatedAt.toISOString(),
            })),
        }, { 'Cache-Control': 'private, no-store' });
        return true;
    }
    const metaMatch = /^\/api\/notes\/([^/]+)$/.exec(pathname);
    if (method === 'GET' && metaMatch) {
        const id = metaMatch[1] || '';
        const user = await requireAuth(req);
        if (!UUID_RE.test(id)) {
            throw new HttpError(404, 'Note not found');
        }
        const db = getDb(false);
        const rows = await db
            .select({
            id: courseNotes.id,
            driveFileId: courseNotes.driveFileId,
            courseSlug: courseNotes.courseSlug,
            folderName: courseNotes.folderName,
            title: courseNotes.title,
            pageCount: courseNotes.pageCount,
            pdfData: courseNotes.pdfData,
        })
            .from(courseNotes)
            .where(eq(courseNotes.id, id))
            .limit(1);
        const note = rows[0];
        if (!note) {
            throw new HttpError(404, 'Note not found');
        }
        await assertNotesUserApproved(user, note.courseSlug);
        let pageCount = note.pageCount;
        if (!pageCount) {
            let pdfBytes;
            if (note.driveFileId.startsWith('db:') && note.pdfData) {
                pdfBytes = new Uint8Array(Buffer.from(note.pdfData, 'base64'));
            }
            else {
                const inFolder = await verifyFileInNotesFolder(note.driveFileId);
                if (!inFolder)
                    throw new HttpError(404, 'Note not found');
                pdfBytes = await getCachedPdfBytes(note.driveFileId);
            }
            pageCount = await getPdfPageCount(pdfBytes);
            await db
                .update(courseNotes)
                .set({ pageCount, updatedAt: new Date() })
                .where(eq(courseNotes.id, note.id));
        }
        sendJson(res, 200, {
            note: {
                id: note.id,
                courseSlug: note.courseSlug,
                folderName: note.folderName,
                title: note.title,
                pageCount,
            },
        }, { 'Cache-Control': 'private, no-store' });
        return true;
    }
    const pageMatch = /^\/api\/notes\/([^/]+)\/page\/(\d+)$/.exec(pathname);
    if (method === 'GET' && pageMatch) {
        const id = pageMatch[1] || '';
        const pageNumber = Number(pageMatch[2]);
        const user = await requireAuth(req);
        const limit = checkRateLimit(`notes:page:${user.id}:${getClientIp(req)}`, 45, 60_000);
        if (!limit.allowed) {
            throw new HttpError(429, 'Too many page requests. Please slow down.', {
                'Retry-After': String(limit.retryAfterSec),
            });
        }
        if (!UUID_RE.test(id) || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 500) {
            throw new HttpError(400, 'Invalid note page request');
        }
        const db = getDb(false);
        const rows = await db
            .select({
            id: courseNotes.id,
            driveFileId: courseNotes.driveFileId,
            courseSlug: courseNotes.courseSlug,
            pageCount: courseNotes.pageCount,
        })
            .from(courseNotes)
            .where(eq(courseNotes.id, id))
            .limit(1);
        const note = rows[0];
        if (!note) {
            throw new HttpError(404, 'Note not found');
        }
        await assertNotesUserApproved(user, note.courseSlug);
        const pageCacheKey = `${note.id}:${pageNumber}:${user.email.toLowerCase()}`;
        const cachedPage = renderedPageCache.get(pageCacheKey);
        let rendered;
        if (cachedPage && cachedPage.expiresAt > Date.now()) {
            rendered = { png: cachedPage.buf, pageCount: cachedPage.pageCount };
        }
        else {
            let pdfBytes;
            const memHit = pdfMemoryCache.get(note.driveFileId);
            if (memHit && memHit.expiresAt > Date.now()) {
                pdfBytes = memHit.bytes;
            }
            else if (note.driveFileId.startsWith('db:')) {
                const dataRows = await db
                    .select({ pdfData: courseNotes.pdfData })
                    .from(courseNotes)
                    .where(eq(courseNotes.id, note.id))
                    .limit(1);
                const rawB64 = dataRows[0]?.pdfData;
                if (!rawB64)
                    throw new HttpError(404, 'Note not found');
                pdfBytes = new Uint8Array(Buffer.from(rawB64, 'base64'));
                if (pdfMemoryCache.size >= PDF_CACHE_MAX) {
                    const oldestKey = pdfMemoryCache.keys().next().value;
                    if (oldestKey)
                        pdfMemoryCache.delete(oldestKey);
                }
                pdfMemoryCache.set(note.driveFileId, { bytes: pdfBytes, expiresAt: Date.now() + PDF_CACHE_TTL_MS });
            }
            else {
                const inFolder = await isDriveFileVerified(note.driveFileId);
                if (!inFolder) {
                    throw new HttpError(404, 'Note not found');
                }
                pdfBytes = await getCachedPdfBytes(note.driveFileId);
            }
            const dateStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
            try {
                rendered = await renderWatermarkedPdfPage({
                    pdfBytes,
                    pageNumber,
                    watermarkText: `${user.email} · ${dateStamp} UTC`,
                });
            }
            catch (err) {
                if (err instanceof RangeError) {
                    throw new HttpError(404, err.message);
                }
                throw err;
            }
            if (renderedPageCache.size >= PAGE_CACHE_MAX) {
                const oldestKey = renderedPageCache.keys().next().value;
                if (oldestKey)
                    renderedPageCache.delete(oldestKey);
            }
            renderedPageCache.set(pageCacheKey, {
                buf: rendered.png,
                pageCount: rendered.pageCount,
                expiresAt: Date.now() + PAGE_CACHE_TTL_MS,
            });
        }
        if (note.pageCount !== rendered.pageCount) {
            await db
                .update(courseNotes)
                .set({ pageCount: rendered.pageCount, updatedAt: new Date() })
                .where(eq(courseNotes.id, note.id));
        }
        await db.insert(auditLog).values({
            actorId: user.id,
            action: 'notes.view_page',
            entityType: 'course_note',
            entityId: note.id,
            meta: { page: pageNumber, email: user.email, ip: getClientIp(req) },
        });
        const originHeader = res.getHeader('Access-Control-Allow-Origin');
        res.writeHead(200, {
            'Content-Type': 'image/webp',
            'Content-Length': String(rendered.png.byteLength),
            'Content-Disposition': 'inline',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            ...(typeof originHeader === 'string'
                ? {
                    'Access-Control-Allow-Origin': originHeader,
                    'Access-Control-Allow-Credentials': 'true',
                    'Vary': 'Origin',
                }
                : {}),
        });
        res.end(rendered.png);
        return true;
    }
    if (method === 'POST' && pathname === '/api/admin/notes/upload') {
        await requireRole(req, 'admin');
        if (!isDriveNotesConfigured()) {
            throw new HttpError(503, 'Google Drive notes storage is not configured');
        }
        const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        const courseSlug = (requestUrl.searchParams.get('courseSlug') || 'general')
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '') || 'general';
        const folderName = (requestUrl.searchParams.get('folderName') || courseSlug).trim().slice(0, 100);
        const title = (requestUrl.searchParams.get('title') || 'Course Notes').trim().slice(0, 140);
        const pdfBuffer = await readRawBody(req, MAX_UPLOAD_BYTES);
        if (pdfBuffer.byteLength < 8 || pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
            throw new HttpError(400, 'Uploaded file must be a valid PDF');
        }
        const pageCount = await getPdfPageCount(new Uint8Array(pdfBuffer));
        let driveFileId;
        let pdfData = null;
        try {
            const uploaded = await uploadPdfToCourseFolder({
                folderName,
                fileName: `${title}.pdf`,
                pdfBytes: pdfBuffer,
            });
            driveFileId = uploaded.driveFileId;
        }
        catch (uploadErr) {
            const msg = uploadErr instanceof Error ? uploadErr.message : '';
            // Personal My Drive folders reject Service Account uploads with 403 (0 GB service account quota).
            // Fall back to storing the PDF in Postgres so Admin Dashboard uploads work without a Shared Drive.
            if (msg.includes('(403)')) {
                driveFileId = `db:${crypto.randomUUID()}`;
                pdfData = pdfBuffer.toString('base64');
            }
            else {
                throw uploadErr;
            }
        }
        const db = getDb(false);
        const inserted = await db
            .insert(courseNotes)
            .values({
            driveFileId,
            courseSlug,
            folderName,
            title,
            pageCount,
            pdfData,
            updatedAt: new Date(),
        })
            .returning({
            id: courseNotes.id,
            courseSlug: courseNotes.courseSlug,
            folderName: courseNotes.folderName,
            title: courseNotes.title,
            pageCount: courseNotes.pageCount,
        });
        lastDriveSyncAt = Date.now();
        sendJson(res, 201, { note: inserted[0] }, { 'Cache-Control': 'private, no-store' });
        return true;
    }
    const adminDeleteMatch = /^\/api\/admin\/notes\/([^/]+)$/.exec(pathname);
    if (method === 'DELETE' && adminDeleteMatch) {
        const admin = await requireRole(req, 'admin');
        const id = adminDeleteMatch[1] || '';
        if (!UUID_RE.test(id)) {
            throw new HttpError(404, 'Note not found');
        }
        const db = getDb(false);
        const rows = await db
            .select({
            id: courseNotes.id,
            driveFileId: courseNotes.driveFileId,
            title: courseNotes.title,
        })
            .from(courseNotes)
            .where(eq(courseNotes.id, id))
            .limit(1);
        const note = rows[0];
        if (!note) {
            throw new HttpError(404, 'Note not found');
        }
        if (!note.driveFileId.startsWith('db:') && isDriveNotesConfigured()) {
            await deleteDrivePdf(note.driveFileId);
        }
        await db.delete(courseNotes).where(eq(courseNotes.id, note.id));
        pdfMemoryCache.delete(note.driveFileId);
        lastDriveSyncAt = Date.now();
        await db.insert(auditLog).values({
            actorId: admin.id,
            action: 'notes.delete',
            entityType: 'course_note',
            entityId: note.id,
            meta: { title: note.title },
        });
        sendJson(res, 200, { ok: true, id: note.id }, { 'Cache-Control': 'private, no-store' });
        return true;
    }
    return false;
}
