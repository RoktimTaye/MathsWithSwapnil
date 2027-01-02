import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { auditLog, courseSettings, enrollments, orders, profiles } from '../db/schema.js';
import { requireRole } from '../lib/auth.js';
import { generateToken, hashPassword } from '../lib/crypto.js';
import { HttpError, readJsonBody, sendJson } from '../lib/http.js';
import { getWpCourseById, getWpCourseBySlug } from '../lib/wordpress.js';
const DAY_MS = 24 * 60 * 60 * 1000;
const emailSchema = z.string().trim().toLowerCase().email().max(254);
const grantSchema = z.object({
    email: emailSchema,
    fullName: z.string().trim().max(120).optional(),
    courseSlug: z.string().trim().min(1).max(120),
    days: z.coerce.number().int().min(1).max(3650).optional(),
    expiresAt: z.string().trim().optional(),
});
const revokeSchema = z.object({
    email: emailSchema,
    courseSlug: z.string().trim().min(1).max(120),
});
const enrollStatusSchema = z.object({
    courseSlug: z.string().trim().min(1).max(120),
    enrollEnabled: z.boolean(),
});
const importSchema = z.object({
    defaultCourseSlug: z.string().trim().min(1).max(120),
    days: z.coerce.number().int().min(1).max(3650).optional(),
    expiresAt: z.string().trim().optional(),
    rows: z
        .array(z.object({
        email: z.string().trim().toLowerCase(),
        fullName: z.string().trim().max(120).optional(),
        courseId: z.string().trim().optional(),
    }))
        .min(1)
        .max(500),
});
function resolvePeriodEnd(days, expiresAt, fallbackDays) {
    if (expiresAt) {
        const ms = Date.parse(expiresAt);
        if (!Number.isFinite(ms)) {
            throw new HttpError(400, 'Invalid expiresAt date');
        }
        return new Date(ms);
    }
    const safeDays = typeof days === 'number' && days >= 1 && days <= 3650 ? days : fallbackDays;
    return new Date(Date.now() + safeDays * DAY_MS);
}
async function ensureStudentProfile(email, fullName) {
    const db = getDb(false);
    const existing = await db
        .select({ id: profiles.id, email: profiles.email, fullName: profiles.fullName })
        .from(profiles)
        .where(eq(profiles.email, email))
        .limit(1);
    if (existing[0]) {
        if (fullName && fullName.trim().length >= 2 && existing[0].fullName === existing[0].email.split('@')[0]) {
            await db.update(profiles).set({ fullName: fullName.trim() }).where(eq(profiles.id, existing[0].id));
            return { ...existing[0], fullName: fullName.trim() };
        }
        return existing[0];
    }
    const resolvedName = (fullName?.trim() || email.split('@')[0] || 'Student').slice(0, 120);
    const passwordHash = await hashPassword(generateToken());
    const inserted = await db
        .insert(profiles)
        .values({
        email,
        fullName: resolvedName,
        passwordHash,
        role: 'student',
    })
        .returning({ id: profiles.id, email: profiles.email, fullName: profiles.fullName });
    const created = inserted[0];
    if (!created)
        throw new HttpError(500, 'Failed to create student profile');
    return created;
}
async function upsertEnrollment(params) {
    const db = getDb(false);
    const existing = await db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(and(eq(enrollments.userId, params.userId), eq(enrollments.courseId, params.courseId)))
        .limit(1);
    if (existing[0]) {
        await db
            .update(enrollments)
            .set({ status: 'active', currentPeriodEnd: params.periodEnd })
            .where(eq(enrollments.id, existing[0].id));
        return { id: existing[0].id, currentPeriodEnd: params.periodEnd };
    }
    const inserted = await db
        .insert(enrollments)
        .values({
        userId: params.userId,
        courseId: params.courseId,
        status: 'active',
        currentPeriodEnd: params.periodEnd,
    })
        .returning({ id: enrollments.id });
    return { id: inserted[0]?.id ?? '', currentPeriodEnd: params.periodEnd };
}
export async function handleAdminEnrollmentsRoute(req, res, method, pathname) {
    if (method === 'GET' && pathname === '/api/admin/analytics') {
        await requireRole(req, 'admin');
        const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        const daysParam = Number(url.searchParams.get('days') || '30');
        const days = Number.isFinite(daysParam) && daysParam >= 7 && daysParam <= 90 ? Math.round(daysParam) : 30;
        const db = getDb(false);
        const now = new Date();
        const nowMs = now.getTime();
        const since = new Date(nowMs - (days - 1) * DAY_MS);
        since.setUTCHours(0, 0, 0, 0);
        const [totalsRows, windowEnrollments, paidOrders, recentRows] = await Promise.all([
            db
                .select({
                total: sql `count(*)::int`,
                active: sql `count(*) filter (where ${enrollments.status} = 'active' and ${enrollments.currentPeriodEnd} > ${now})::int`,
            })
                .from(enrollments),
            db
                .select({ enrolledAt: enrollments.enrolledAt })
                .from(enrollments)
                .where(gte(enrollments.enrolledAt, since)),
            db
                .select({
                amountPaise: orders.amountPaise,
                createdAt: orders.createdAt,
            })
                .from(orders)
                .where(and(eq(orders.status, 'paid'), gte(orders.createdAt, since))),
            db
                .select({
                id: enrollments.id,
                courseId: enrollments.courseId,
                status: enrollments.status,
                currentPeriodEnd: enrollments.currentPeriodEnd,
                enrolledAt: enrollments.enrolledAt,
                email: profiles.email,
                fullName: profiles.fullName,
            })
                .from(enrollments)
                .innerJoin(profiles, eq(enrollments.userId, profiles.id))
                .orderBy(desc(enrollments.enrolledAt))
                .limit(60),
        ]);
        const seriesMap = new Map();
        for (let i = 0; i < days; i++) {
            const d = new Date(since.getTime() + i * DAY_MS);
            const key = d.toISOString().slice(0, 10);
            seriesMap.set(key, { date: key, enrollments: 0, revenueInr: 0 });
        }
        for (const row of windowEnrollments) {
            const key = row.enrolledAt.toISOString().slice(0, 10);
            const bucket = seriesMap.get(key);
            if (bucket)
                bucket.enrollments += 1;
        }
        let windowRevenueInr = 0;
        for (const ord of paidOrders) {
            const inr = Math.round(ord.amountPaise / 100);
            windowRevenueInr += inr;
            const key = ord.createdAt.toISOString().slice(0, 10);
            const bucket = seriesMap.get(key);
            if (bucket)
                bucket.revenueInr += inr;
        }
        sendJson(res, 200, {
            days,
            activeEnrollments: totalsRows[0]?.active ?? 0,
            totalEnrollments: totalsRows[0]?.total ?? 0,
            windowRevenueInr,
            paidOrdersCount: paidOrders.length,
            series: Array.from(seriesMap.values()),
            recentEnrollments: recentRows.map((r) => ({
                id: r.id,
                email: r.email,
                fullName: r.fullName,
                courseId: r.courseId,
                status: r.status,
                active: r.status === 'active' && Boolean(r.currentPeriodEnd && r.currentPeriodEnd.getTime() > nowMs),
                date: r.enrolledAt.toISOString().slice(0, 10),
                currentPeriodEnd: r.currentPeriodEnd ? r.currentPeriodEnd.toISOString() : null,
            })),
        });
        return true;
    }
    if (method === 'GET' && pathname === '/api/admin/enrollments') {
        await requireRole(req, 'admin');
        const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        const courseSlug = url.searchParams.get('courseSlug')?.trim() || '';
        let filterCourseId = null;
        if (courseSlug) {
            const detail = await getWpCourseBySlug(courseSlug);
            if (!detail)
                throw new HttpError(404, 'Course not found');
            filterCourseId = detail.course.id;
        }
        const db = getDb(false);
        const nowMs = Date.now();
        const baseQuery = db
            .select({
            id: enrollments.id,
            email: profiles.email,
            fullName: profiles.fullName,
            courseId: enrollments.courseId,
            status: enrollments.status,
            currentPeriodEnd: enrollments.currentPeriodEnd,
            createdAt: enrollments.enrolledAt,
        })
            .from(enrollments)
            .innerJoin(profiles, eq(enrollments.userId, profiles.id));
        const rows = filterCourseId
            ? await baseQuery
                .where(eq(enrollments.courseId, filterCourseId))
                .orderBy(desc(enrollments.enrolledAt))
            : await baseQuery.orderBy(desc(enrollments.enrolledAt));
        sendJson(res, 200, {
            enrollments: rows.map((r) => {
                const endMs = r.currentPeriodEnd ? r.currentPeriodEnd.getTime() : 0;
                const active = r.status === 'active' && endMs > nowMs;
                const daysRemaining = active ? Math.max(1, Math.ceil((endMs - nowMs) / DAY_MS)) : 0;
                return {
                    id: r.id,
                    email: r.email,
                    fullName: r.fullName,
                    courseId: r.courseId,
                    status: r.status,
                    active,
                    daysRemaining,
                    currentPeriodEnd: r.currentPeriodEnd ? r.currentPeriodEnd.toISOString() : null,
                    createdAt: r.createdAt.toISOString(),
                };
            }),
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/admin/enrollments/grant') {
        const admin = await requireRole(req, 'admin');
        const parsed = grantSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            throw new HttpError(400, 'Please enter a valid student email and course.');
        }
        const detail = await getWpCourseBySlug(parsed.data.courseSlug);
        if (!detail) {
            throw new HttpError(404, 'Course not found');
        }
        const periodEnd = resolvePeriodEnd(parsed.data.days, parsed.data.expiresAt, detail.course.validityDays);
        const profile = await ensureStudentProfile(parsed.data.email, parsed.data.fullName);
        const saved = await upsertEnrollment({
            userId: profile.id,
            courseId: detail.course.id,
            periodEnd,
        });
        const db = getDb(false);
        await db.insert(auditLog).values({
            actorId: admin.id,
            action: 'admin:grant_enrollment',
            entityType: 'enrollment',
            entityId: saved.id,
            meta: {
                email: profile.email,
                courseSlug: detail.course.slug,
                currentPeriodEnd: periodEnd.toISOString(),
            },
        });
        sendJson(res, 200, {
            ok: true,
            enrollment: {
                id: saved.id,
                email: profile.email,
                fullName: profile.fullName,
                courseSlug: detail.course.slug,
                currentPeriodEnd: periodEnd.toISOString(),
            },
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/admin/enrollments/revoke') {
        const admin = await requireRole(req, 'admin');
        const parsed = revokeSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
            throw new HttpError(400, 'Invalid revoke payload');
        }
        const detail = await getWpCourseBySlug(parsed.data.courseSlug);
        if (!detail)
            throw new HttpError(404, 'Course not found');
        const db = getDb(false);
        const userRows = await db
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.email, parsed.data.email))
            .limit(1);
        if (userRows[0]) {
            await db
                .update(enrollments)
                .set({ status: 'cancelled', currentPeriodEnd: new Date() })
                .where(and(eq(enrollments.userId, userRows[0].id), eq(enrollments.courseId, detail.course.id)));
            await db.insert(auditLog).values({
                actorId: admin.id,
                action: 'admin:revoke_enrollment',
                entityType: 'enrollment',
                entityId: `${userRows[0].id}:${detail.course.id}`,
                meta: { email: parsed.data.email, courseSlug: detail.course.slug },
            });
        }
        sendJson(res, 200, { ok: true });
        return true;
    }
    if (method === 'POST' && pathname === '/api/admin/enrollments/import') {
        const admin = await requireRole(req, 'admin');
        const parsed = importSchema.safeParse(await readJsonBody(req, 512 * 1024));
        if (!parsed.success) {
            throw new HttpError(400, 'Invalid CSV import payload');
        }
        const defaultDetail = await getWpCourseBySlug(parsed.data.defaultCourseSlug);
        if (!defaultDetail)
            throw new HttpError(404, 'Default course not found');
        const periodEnd = resolvePeriodEnd(parsed.data.days, parsed.data.expiresAt, defaultDetail.course.validityDays);
        let skipped = 0;
        const validRows = [];
        for (const row of parsed.data.rows) {
            const emailCheck = emailSchema.safeParse(row.email);
            if (!emailCheck.success) {
                skipped++;
                continue;
            }
            if (row.courseId !== undefined && row.courseId.trim() === '') {
                skipped++;
                continue;
            }
            let targetCourseId = defaultDetail.course.id;
            if (row.courseId && row.courseId.trim()) {
                const firstId = row.courseId.split(/[,;|]/)[0]?.trim() || '';
                const matchedCourse = firstId ? await getWpCourseById(firstId) : null;
                if (!matchedCourse) {
                    skipped++;
                    continue;
                }
                targetCourseId = matchedCourse.id;
            }
            validRows.push({ email: emailCheck.data, fullName: row.fullName, courseId: targetCourseId });
        }
        const db = getDb(false);
        let imported = 0;
        if (validRows.length > 0) {
            const uniqueEmails = Array.from(new Set(validRows.map((r) => r.email)));
            const existingProfiles = await db
                .select({ id: profiles.id, email: profiles.email })
                .from(profiles)
                .where(inArray(profiles.email, uniqueEmails));
            const emailToUserId = new Map(existingProfiles.map((p) => [p.email, p.id]));
            const missingProfiles = [];
            const sharedDummyHash = await hashPassword(generateToken());
            for (const email of uniqueEmails) {
                if (emailToUserId.has(email))
                    continue;
                const rowMatch = validRows.find((r) => r.email === email);
                const fullName = (rowMatch?.fullName?.trim() || email.split('@')[0] || 'Student').slice(0, 120);
                missingProfiles.push({ email, fullName, passwordHash: sharedDummyHash, role: 'student' });
            }
            if (missingProfiles.length > 0) {
                const inserted = await db
                    .insert(profiles)
                    .values(missingProfiles)
                    .onConflictDoNothing({ target: profiles.email })
                    .returning({ id: profiles.id, email: profiles.email });
                for (const p of inserted) {
                    emailToUserId.set(p.email, p.id);
                }
            }
            const userIds = Array.from(new Set(Array.from(emailToUserId.values())));
            const existingEnrollments = userIds.length > 0
                ? await db
                    .select({ id: enrollments.id, userId: enrollments.userId, courseId: enrollments.courseId })
                    .from(enrollments)
                    .where(inArray(enrollments.userId, userIds))
                : [];
            const existingMap = new Map(existingEnrollments.map((e) => [`${e.userId}:${e.courseId}`, e.id]));
            const toUpdateIds = [];
            const toInsertRows = [];
            const seenPairs = new Set();
            for (const row of validRows) {
                const userId = emailToUserId.get(row.email);
                if (!userId)
                    continue;
                const pairKey = `${userId}:${row.courseId}`;
                if (seenPairs.has(pairKey))
                    continue;
                seenPairs.add(pairKey);
                const existingId = existingMap.get(pairKey);
                if (existingId) {
                    toUpdateIds.push(existingId);
                }
                else {
                    toInsertRows.push({
                        userId,
                        courseId: row.courseId,
                        status: 'active',
                        currentPeriodEnd: periodEnd,
                    });
                }
                imported++;
            }
            if (toUpdateIds.length > 0) {
                await db
                    .update(enrollments)
                    .set({ status: 'active', currentPeriodEnd: periodEnd })
                    .where(inArray(enrollments.id, toUpdateIds));
            }
            if (toInsertRows.length > 0) {
                await db.insert(enrollments).values(toInsertRows);
            }
        }
        await db.insert(auditLog).values({
            actorId: admin.id,
            action: 'admin:import_enrollments',
            entityType: 'enrollment',
            entityId: defaultDetail.course.id,
            meta: { imported, skipped, currentPeriodEnd: periodEnd.toISOString() },
        });
        sendJson(res, 200, {
            ok: true,
            imported,
            skipped,
            currentPeriodEnd: periodEnd.toISOString(),
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/admin/courses/enroll-status') {
        const admin = await requireRole(req, 'admin');
        const body = await readJsonBody(req);
        const parsed = enrollStatusSchema.safeParse(body);
        if (!parsed.success) {
            throw new HttpError(400, 'Valid courseSlug and enrollEnabled boolean are required');
        }
        const detail = await getWpCourseBySlug(parsed.data.courseSlug);
        if (!detail) {
            throw new HttpError(404, 'Course not found');
        }
        const db = getDb(false);
        await db
            .insert(courseSettings)
            .values({
            courseId: detail.course.id,
            enrollEnabled: parsed.data.enrollEnabled,
            updatedAt: new Date(),
        })
            .onConflictDoUpdate({
            target: courseSettings.courseId,
            set: {
                enrollEnabled: parsed.data.enrollEnabled,
                updatedAt: new Date(),
            },
        });
        await db.insert(auditLog).values({
            actorId: admin.id,
            action: 'admin:toggle_enroll',
            entityType: 'course_settings',
            entityId: detail.course.id,
            meta: { courseSlug: detail.course.slug, enrollEnabled: parsed.data.enrollEnabled },
        });
        sendJson(res, 200, {
            ok: true,
            courseSlug: detail.course.slug,
            courseId: detail.course.id,
            enrollEnabled: parsed.data.enrollEnabled,
        });
        return true;
    }
    return false;
}
