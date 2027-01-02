import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { courseMessages, enrollments } from '../db/schema.js';
import { requireAuth, requireRole } from '../lib/auth.js';
import { forwardStudentMessageToDiscord, syncDiscordRepliesForThread } from '../lib/discord-messenger.js';
import { getClientIp, HttpError, readJsonBody, sendJson } from '../lib/http.js';
import { checkRateLimit } from '../lib/rate-limit.js';
import { getWpCourseBySlug, listWpCourses } from '../lib/wordpress.js';
const SLUG_RE = /^[a-z0-9-]+$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_MESSAGES_PER_THREAD = 100;
const createMessageSchema = z.object({
    content: z.string().trim().min(1, 'Message cannot be empty').max(2000, 'Message max 2000 characters'),
    lessonTitle: z.string().trim().max(200).optional(),
    studentId: z.string().uuid().optional(),
});
const editMessageSchema = z.object({
    content: z.string().trim().min(1, 'Message cannot be empty').max(2000, 'Message max 2000 characters'),
});
async function assertStudentCourseAccess(user, courseId) {
    if (user.role === 'admin')
        return;
    const db = getDb(false);
    const rows = await db
        .select({ currentPeriodEnd: enrollments.currentPeriodEnd })
        .from(enrollments)
        .where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, courseId), eq(enrollments.status, 'active')))
        .limit(1);
    const row = rows[0];
    if (!row || (row.currentPeriodEnd && row.currentPeriodEnd.getTime() <= Date.now())) {
        throw new HttpError(403, 'Active course enrollment required to use Course Messenger');
    }
}
function serializeMessage(row) {
    return {
        id: row.id,
        studentId: row.studentId,
        sender: row.senderRole === 'admin' ? 'admin' : 'student',
        senderName: row.senderName,
        lessonTitle: row.lessonTitle ?? undefined,
        text: row.content,
        sentAt: row.createdAt.toISOString(),
    };
}
export async function handleMessagesRoute(req, res, method, pathname) {
    if (method === 'GET' && pathname === '/api/admin/messages/counts') {
        await requireRole(req, 'admin');
        const db = getDb(false);
        const [grouped, wpCourses] = await Promise.all([
            db
                .select({
                courseId: courseMessages.courseId,
                count: sql `count(*)::int`,
            })
                .from(courseMessages)
                .groupBy(courseMessages.courseId),
            listWpCourses(),
        ]);
        const idToSlug = new Map(wpCourses.map((c) => [c.id, c.slug]));
        const countsBySlug = {};
        for (const row of grouped) {
            const slug = idToSlug.get(row.courseId);
            if (slug)
                countsBySlug[slug] = row.count;
        }
        sendJson(res, 200, { countsBySlug });
        return true;
    }
    const listMatch = /^\/api\/courses\/([^/]+)\/messages$/.exec(pathname);
    if (listMatch) {
        const slug = listMatch[1] || '';
        if (!SLUG_RE.test(slug))
            throw new HttpError(404, 'Course not found');
        const user = await requireAuth(req);
        const detail = await getWpCourseBySlug(slug);
        if (!detail)
            throw new HttpError(404, 'Course not found');
        await assertStudentCourseAccess(user, detail.course.id);
        const db = getDb(false);
        if (method === 'GET') {
            const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
            const filterStudentId = reqUrl.searchParams.get('studentId');
            const syncTargetId = user.role === 'admin'
                ? filterStudentId && UUID_RE.test(filterStudentId)
                    ? filterStudentId
                    : null
                : user.id;
            if (syncTargetId) {
                try {
                    await syncDiscordRepliesForThread(detail.course.id, syncTargetId);
                }
                catch (err) {
                    console.error('[discord] Failed to sync replies via REST:', err);
                }
            }
            const condition = user.role === 'admin'
                ? filterStudentId && UUID_RE.test(filterStudentId)
                    ? and(eq(courseMessages.courseId, detail.course.id), eq(courseMessages.studentId, filterStudentId))
                    : eq(courseMessages.courseId, detail.course.id)
                : and(eq(courseMessages.courseId, detail.course.id), eq(courseMessages.studentId, user.id));
            const rows = await db
                .select()
                .from(courseMessages)
                .where(condition)
                .orderBy(desc(courseMessages.createdAt))
                .limit(MAX_MESSAGES_PER_THREAD);
            rows.reverse();
            sendJson(res, 200, { messages: rows.map(serializeMessage) });
            return true;
        }
        if (method === 'POST') {
            const limit = checkRateLimit(`msg:post:${user.id}:${getClientIp(req)}`, 20, 60_000);
            if (!limit.allowed) {
                throw new HttpError(429, 'Too many messages. Please wait a moment.', {
                    'Retry-After': String(limit.retryAfterSec),
                });
            }
            const parsed = createMessageSchema.safeParse(await readJsonBody(req));
            if (!parsed.success) {
                throw new HttpError(400, parsed.error.issues[0]?.message || 'Invalid message');
            }
            let targetStudentId = user.id;
            if (user.role === 'admin') {
                if (parsed.data.studentId) {
                    targetStudentId = parsed.data.studentId;
                }
                else {
                    const latestStudent = await db
                        .select({ studentId: courseMessages.studentId })
                        .from(courseMessages)
                        .where(and(eq(courseMessages.courseId, detail.course.id), eq(courseMessages.senderRole, 'student')))
                        .orderBy(desc(courseMessages.createdAt))
                        .limit(1);
                    targetStudentId = latestStudent[0]?.studentId ?? user.id;
                }
            }
            const inserted = await db
                .insert(courseMessages)
                .values({
                courseId: detail.course.id,
                studentId: targetStudentId,
                senderRole: user.role === 'admin' ? 'admin' : 'student',
                senderName: user.fullName,
                lessonTitle: parsed.data.lessonTitle ?? null,
                content: parsed.data.content,
            })
                .returning();
            const created = inserted[0];
            if (!created)
                throw new HttpError(500, 'Failed to save message');
            if (user.role !== 'admin') {
                void forwardStudentMessageToDiscord({
                    courseId: detail.course.id,
                    courseSlug: detail.course.slug,
                    courseTitle: detail.course.title,
                    studentId: targetStudentId,
                    studentName: user.fullName,
                    studentEmail: user.email,
                    lessonTitle: parsed.data.lessonTitle ?? null,
                    content: parsed.data.content,
                }).catch((err) => {
                    console.error('[discord] Failed to forward student message:', err);
                });
            }
            sendJson(res, 201, { message: serializeMessage(created) });
            return true;
        }
    }
    const itemMatch = /^\/api\/courses\/([^/]+)\/messages\/([^/]+)$/.exec(pathname);
    if (itemMatch) {
        const slug = itemMatch[1] || '';
        const messageId = itemMatch[2] || '';
        if (!SLUG_RE.test(slug) || !UUID_RE.test(messageId)) {
            throw new HttpError(404, 'Message not found');
        }
        const user = await requireAuth(req);
        const detail = await getWpCourseBySlug(slug);
        if (!detail)
            throw new HttpError(404, 'Course not found');
        await assertStudentCourseAccess(user, detail.course.id);
        const db = getDb(false);
        const existingRows = await db
            .select()
            .from(courseMessages)
            .where(and(eq(courseMessages.id, messageId), eq(courseMessages.courseId, detail.course.id)))
            .limit(1);
        const existing = existingRows[0];
        if (!existing)
            throw new HttpError(404, 'Message not found');
        const isOwner = user.role === 'admin'
            ? existing.senderRole === 'admin'
            : existing.studentId === user.id && existing.senderRole === 'student';
        if (method === 'PATCH') {
            if (!isOwner)
                throw new HttpError(403, 'You can only edit your own messages');
            const parsed = editMessageSchema.safeParse(await readJsonBody(req));
            if (!parsed.success) {
                throw new HttpError(400, parsed.error.issues[0]?.message || 'Invalid message');
            }
            const updated = await db
                .update(courseMessages)
                .set({ content: parsed.data.content })
                .where(eq(courseMessages.id, existing.id))
                .returning();
            const row = updated[0];
            if (!row)
                throw new HttpError(404, 'Message not found');
            sendJson(res, 200, { message: serializeMessage(row) });
            return true;
        }
        if (method === 'DELETE') {
            if (user.role !== 'admin' && !isOwner) {
                throw new HttpError(403, 'You can only delete your own messages');
            }
            await db.delete(courseMessages).where(eq(courseMessages.id, existing.id));
            sendJson(res, 200, { ok: true, id: existing.id });
            return true;
        }
    }
    return false;
}
