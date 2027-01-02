import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { courseSettings, enrollments, orders, payments, webhookEvents } from '../db/schema.js';
import { getRazorpayConfig } from '../env.js';
import { requireAuth } from '../lib/auth.js';
import { getClientIp, HttpError, readJsonBody, readRawBody, sendJson } from '../lib/http.js';
import { checkRateLimit } from '../lib/rate-limit.js';
import { captureRazorpayPayment, createRazorpayOrder, fetchRazorpayPayment, verifyPaymentSignature, verifyWebhookSignature, } from '../lib/razorpay.js';
import { getWpCourseById, listWpCourses } from '../lib/wordpress.js';
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_VALIDITY_DAYS = 30;
const WEBHOOK_MAX_BYTES = 256 * 1024; // 256 KB
const createOrderSchema = z.object({
    courseId: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
});
const verifyPaymentSchema = z.object({
    razorpay_order_id: z.string().min(1).max(128),
    razorpay_payment_id: z.string().min(1).max(128),
    razorpay_signature: z.string().min(1).max(256),
});
function nextPeriodEnd(current, now, validityDays, courseStartAt) {
    const safeDays = Number.isInteger(validityDays) && validityDays >= 1 && validityDays <= 3650
        ? validityDays
        : DEFAULT_VALIDITY_DAYS;
    const effectiveStart = courseStartAt && courseStartAt.getTime() > now.getTime()
        ? courseStartAt.getTime()
        : now.getTime();
    const base = current && current.getTime() > effectiveStart
        ? current.getTime()
        : effectiveStart;
    return new Date(base + safeDays * DAY_MS);
}
async function captureAndExtendEnrollment(params) {
    const db = getDb(false);
    const now = new Date();
    const claimed = await db
        .update(orders)
        .set({ status: 'paid' })
        .where(and(eq(orders.id, params.orderId), ne(orders.status, 'paid')))
        .returning({ id: orders.id });
    await db
        .insert(payments)
        .values({
        orderId: params.orderId,
        razorpayPaymentId: params.razorpayPaymentId,
        razorpaySignature: params.razorpaySignature,
        status: 'captured',
        method: params.method ?? null,
        rawEvent: params.rawEvent ?? null,
    })
        .onConflictDoNothing({ target: payments.razorpayPaymentId });
    const existingEnrollment = await db
        .select({ id: enrollments.id, currentPeriodEnd: enrollments.currentPeriodEnd })
        .from(enrollments)
        .where(and(eq(enrollments.userId, params.userId), eq(enrollments.courseId, params.courseId)))
        .limit(1);
    if (claimed.length === 0 && existingEnrollment[0]?.currentPeriodEnd) {
        return existingEnrollment[0].currentPeriodEnd;
    }
    const wpCourse = await getWpCourseById(params.courseId);
    const validityDays = wpCourse?.validityDays ?? DEFAULT_VALIDITY_DAYS;
    const parsedStartMs = wpCourse?.startAt ? Date.parse(wpCourse.startAt) : NaN;
    const courseStartAt = Number.isFinite(parsedStartMs) ? new Date(parsedStartMs) : null;
    const periodEnd = nextPeriodEnd(existingEnrollment[0]?.currentPeriodEnd ?? null, now, validityDays, courseStartAt);
    if (existingEnrollment[0]) {
        await db
            .update(enrollments)
            .set({ orderId: params.orderId, status: 'active', currentPeriodEnd: periodEnd })
            .where(eq(enrollments.id, existingEnrollment[0].id));
    }
    else {
        await db.insert(enrollments).values({
            userId: params.userId,
            courseId: params.courseId,
            orderId: params.orderId,
            status: 'active',
            currentPeriodEnd: periodEnd,
        });
    }
    return periodEnd;
}
export async function handlePaymentsRoute(req, res, method, pathname) {
    if (method === 'POST' && pathname === '/api/payments/create-order') {
        const user = await requireAuth(req);
        const limit = checkRateLimit(`pay:order:${user.id}:${getClientIp(req)}`, 10, 15 * 60 * 1000);
        if (!limit.allowed) {
            throw new HttpError(429, 'Too many requests', {
                'Retry-After': String(limit.retryAfterSec),
            });
        }
        const body = await readJsonBody(req);
        const parsed = createOrderSchema.safeParse(body);
        if (!parsed.success) {
            throw new HttpError(400, 'Invalid courseId');
        }
        const course = await getWpCourseById(parsed.data.courseId);
        if (!course) {
            throw new HttpError(404, 'Course not found');
        }
        const amountPaise = Math.round(course.priceInr * 100);
        if (amountPaise <= 0) {
            throw new HttpError(400, 'Course is not purchasable');
        }
        const db = getDb(false);
        const [courseSetting] = await db
            .select({ enrollEnabled: courseSettings.enrollEnabled })
            .from(courseSettings)
            .where(eq(courseSettings.courseId, course.id))
            .limit(1);
        if (courseSetting && !courseSetting.enrollEnabled) {
            throw new HttpError(403, 'Enrollment is currently closed for this course.');
        }
        const activeEnrollment = await db
            .select({ currentPeriodEnd: enrollments.currentPeriodEnd })
            .from(enrollments)
            .where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, course.id), eq(enrollments.status, 'active')))
            .limit(1);
        if (activeEnrollment[0]?.currentPeriodEnd &&
            activeEnrollment[0].currentPeriodEnd.getTime() > Date.now()) {
            throw new HttpError(409, 'You are already enrolled in this course');
        }
        const config = getRazorpayConfig();
        const receipt = `mws_${Date.now()}_${user.id.slice(0, 8)}`;
        const razorpayOrder = await createRazorpayOrder(config, {
            amountPaise,
            currency: 'INR',
            receipt,
            notes: { userId: user.id, courseId: course.id },
        });
        await db.insert(orders).values({
            userId: user.id,
            courseId: course.id,
            razorpayOrderId: razorpayOrder.id,
            amountPaise,
            currency: 'INR',
            status: 'created',
        });
        sendJson(res, 201, {
            orderId: razorpayOrder.id,
            amount: amountPaise,
            currency: 'INR',
            validityDays: course.validityDays,
            keyId: config.keyId,
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/payments/verify') {
        const user = await requireAuth(req);
        const limit = checkRateLimit(`pay:verify:${user.id}:${getClientIp(req)}`, 20, 15 * 60 * 1000);
        if (!limit.allowed) {
            throw new HttpError(429, 'Too many requests', {
                'Retry-After': String(limit.retryAfterSec),
            });
        }
        const body = await readJsonBody(req);
        const parsed = verifyPaymentSchema.safeParse(body);
        if (!parsed.success) {
            throw new HttpError(400, 'Invalid payment verification payload');
        }
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
        const db = getDb(false);
        const rows = await db
            .select({
            id: orders.id,
            userId: orders.userId,
            courseId: orders.courseId,
            amountPaise: orders.amountPaise,
            currency: orders.currency,
            status: orders.status,
        })
            .from(orders)
            .where(eq(orders.razorpayOrderId, razorpay_order_id))
            .limit(1);
        const order = rows[0];
        if (!order || order.userId !== user.id) {
            throw new HttpError(404, 'Order not found');
        }
        const config = getRazorpayConfig();
        const valid = verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, config.keySecret);
        if (!valid) {
            throw new HttpError(400, 'Invalid payment signature');
        }
        let paymentMethod = null;
        let paidAtIso = new Date().toISOString();
        if (order.status === 'paid') {
            const existingPay = await db
                .select({ method: payments.method, createdAt: payments.createdAt })
                .from(payments)
                .where(eq(payments.razorpayPaymentId, razorpay_payment_id))
                .limit(1);
            if (existingPay[0]) {
                paymentMethod = existingPay[0].method ?? null;
                paidAtIso = existingPay[0].createdAt.toISOString();
            }
        }
        else {
            let rzpPayment;
            try {
                rzpPayment = await fetchRazorpayPayment(config, razorpay_payment_id);
            }
            catch {
                throw new HttpError(502, 'Unable to confirm payment status with Razorpay. Please retry.');
            }
            if (rzpPayment.status === 'authorized') {
                try {
                    rzpPayment = await captureRazorpayPayment(config, razorpay_payment_id, order.amountPaise, order.currency);
                }
                catch {
                    throw new HttpError(402, 'Payment capture failed. Please retry verification.');
                }
            }
            if (rzpPayment.order_id !== razorpay_order_id ||
                rzpPayment.amount !== order.amountPaise ||
                rzpPayment.currency !== order.currency) {
                throw new HttpError(400, 'Payment details do not match order');
            }
            if (rzpPayment.status !== 'captured') {
                throw new HttpError(402, 'Payment is not captured yet. Please wait or retry.');
            }
            paymentMethod = rzpPayment.method ?? null;
            if (typeof rzpPayment.created_at === 'number' && rzpPayment.created_at > 0) {
                paidAtIso = new Date(rzpPayment.created_at * 1000).toISOString();
            }
        }
        const currentPeriodEnd = await captureAndExtendEnrollment({
            orderId: order.id,
            userId: order.userId,
            courseId: order.courseId,
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature,
            method: paymentMethod,
        });
        sendJson(res, 200, {
            verified: true,
            courseId: order.courseId,
            currentPeriodEnd: currentPeriodEnd.toISOString(),
            paidAt: paidAtIso,
            method: paymentMethod,
        });
        return true;
    }
    if (method === 'POST' && pathname === '/api/webhooks/razorpay') {
        const rawBody = await readRawBody(req, WEBHOOK_MAX_BYTES);
        const sigHeader = req.headers['x-razorpay-signature'];
        const signature = typeof sigHeader === 'string' ? sigHeader : '';
        const config = getRazorpayConfig();
        if (!verifyWebhookSignature(rawBody, signature, config.webhookSecret)) {
            throw new HttpError(400, 'Invalid webhook signature');
        }
        let event;
        try {
            event = JSON.parse(rawBody.toString('utf8'));
        }
        catch {
            throw new HttpError(400, 'Invalid webhook JSON');
        }
        const eventIdHeader = req.headers['x-razorpay-event-id'];
        const eventId = typeof eventIdHeader === 'string' && eventIdHeader.length > 0
            ? eventIdHeader
            : `${event.event ?? 'unknown'}:${event.payload?.payment?.entity?.id ?? event.payload?.refund?.entity?.payment_id ?? ''}`;
        const eventType = event.event ?? 'unknown';
        const db = getDb(false);
        const inserted = await db
            .insert(webhookEvents)
            .values({ eventId, eventType, payload: event })
            .onConflictDoNothing({ target: webhookEvents.eventId })
            .returning({ id: webhookEvents.id });
        if (inserted.length === 0) {
            sendJson(res, 200, { ok: true, duplicate: true });
            return true;
        }
        if (eventType === 'payment.captured') {
            const entity = event.payload?.payment?.entity;
            if (entity?.id && entity.order_id) {
                const orderRows = await db
                    .select({ id: orders.id, userId: orders.userId, courseId: orders.courseId })
                    .from(orders)
                    .where(eq(orders.razorpayOrderId, entity.order_id))
                    .limit(1);
                const order = orderRows[0];
                if (order) {
                    await captureAndExtendEnrollment({
                        orderId: order.id,
                        userId: order.userId,
                        courseId: order.courseId,
                        razorpayPaymentId: entity.id,
                        razorpaySignature: null,
                        method: entity.method ?? null,
                        rawEvent: event,
                    });
                }
            }
        }
        else if (eventType === 'payment.failed') {
            const orderId = event.payload?.payment?.entity?.order_id;
            if (orderId) {
                await db
                    .update(orders)
                    .set({ status: 'failed' })
                    .where(and(eq(orders.razorpayOrderId, orderId), eq(orders.status, 'created')));
            }
        }
        else if (eventType === 'refund.processed') {
            const paymentId = event.payload?.refund?.entity?.payment_id;
            if (paymentId) {
                const paymentRows = await db
                    .select({ orderId: payments.orderId })
                    .from(payments)
                    .where(eq(payments.razorpayPaymentId, paymentId))
                    .limit(1);
                const orderId = paymentRows[0]?.orderId;
                if (orderId) {
                    await db.update(orders).set({ status: 'refunded' }).where(eq(orders.id, orderId));
                    await db
                        .update(enrollments)
                        .set({ status: 'revoked' })
                        .where(eq(enrollments.orderId, orderId));
                }
            }
        }
        sendJson(res, 200, { ok: true });
        return true;
    }
    if (method === 'GET' && pathname === '/api/subscription/status') {
        const user = await requireAuth(req);
        const db = getDb(false);
        const now = new Date();
        const rows = await db
            .select({
            courseId: enrollments.courseId,
            status: enrollments.status,
            currentPeriodEnd: enrollments.currentPeriodEnd,
            enrolledAt: enrollments.enrolledAt,
        })
            .from(enrollments)
            .where(eq(enrollments.userId, user.id));
        const courseIds = [...new Set(rows.map((r) => r.courseId))];
        const courseMap = new Map();
        if (courseIds.length > 0) {
            const wpCourses = await listWpCourses();
            for (const c of wpCourses) {
                if (courseIds.includes(c.id)) {
                    courseMap.set(c.id, { title: c.title, slug: c.slug });
                }
            }
        }
        const subscriptions = rows.map((row) => {
            const courseMeta = courseMap.get(row.courseId);
            const endMs = row.currentPeriodEnd?.getTime() ?? 0;
            const active = row.status === 'active' && endMs > now.getTime();
            const daysRemaining = active ? Math.ceil((endMs - now.getTime()) / (24 * 60 * 60 * 1000)) : 0;
            return {
                courseId: row.courseId,
                courseSlug: courseMeta?.slug ?? null,
                courseTitle: courseMeta?.title ?? null,
                status: row.status,
                active,
                currentPeriodEnd: row.currentPeriodEnd?.toISOString() ?? null,
                daysRemaining,
                enrolledAt: row.enrolledAt.toISOString(),
            };
        });
        sendJson(res, 200, {
            active: subscriptions.some((s) => s.active),
            subscriptions,
        });
        return true;
    }
    return false;
}
