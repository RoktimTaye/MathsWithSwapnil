import { and, desc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { auditLog, enrollments, orders, profiles } from '../db/schema.js';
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
        const since = new Date(Date.now() - (days - 1) * DAY_MS);
        since.setUTCHours(0, 0, 0, 0);
        const [allEnrollments, paidOrders] = await Promise.all([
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
                .orderBy(desc(enrollments.enrolledAt)),
            db
                .select({
                amountPaise: orders.amountPaise,
                createdAt: orders.createdAt,
            })
                .from(orders)
                .where(and(eq(orders.status, 'paid'), gte(orders.createdAt, since))),
        ]);
        const nowMs = Date.now();
        const seriesMap = new Map();
        for (let i = 0; i < days; i++) {
            const d = new Date(since.getTime() + i * DAY_MS);
            const key = d.toISOString().slice(0, 10);
            seriesMap.set(key, { date: key, enrollments: 0, revenueInr: 0 });
        }
        let activeCount = 0;
        for (const row of allEnrollments) {
            if (row.status === 'active' && row.currentPeriodEnd && row.currentPeriodEnd.getTime() > nowMs) {
                activeCount++;
            }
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
            activeEnrollments: activeCount,
            totalEnrollments: allEnrollments.length,
            windowRevenueInr,
            paidOrdersCount: paidOrders.length,
            series: Array.from(seriesMap.values()),
            recentEnrollments: allEnrollments.slice(0, 60).map((r) => ({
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
        let imported = 0;
        let skipped = 0;
        for (const row of parsed.data.rows) {
            const emailCheck = emailSchema.safeParse(row.email);
            if (!emailCheck.success) {
                skipped++;
                continue;
            }
            // When CSV has a courseId column explicitly set to empty string, skip unenrolled WordPress users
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
            const profile = await ensureStudentProfile(emailCheck.data, row.fullName);
            await upsertEnrollment({
                userId: profile.id,
                courseId: targetCourseId,
                periodEnd,
            });
            imported++;
        }
        const db = getDb(false);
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
    return false;
}
