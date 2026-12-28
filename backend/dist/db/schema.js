import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, unique, uuid, } from 'drizzle-orm/pg-core';
export const profiles = pgTable('profiles', {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('student'),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [check('profiles_role_check', sql `${t.role} IN ('student', 'admin')`)]);
export const sessions = pgTable('sessions', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
    index('sessions_user_id_idx').on(t.userId),
    index('sessions_expires_at_idx').on(t.expiresAt),
]);
export const passwordResetTokens = pgTable('password_reset_tokens', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
    index('password_reset_tokens_user_id_idx').on(t.userId),
    index('password_reset_tokens_expires_at_idx').on(t.expiresAt),
]);
export const contactSubmissions = pgTable('contact_submissions', {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    ipAddress: text('ip_address').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
    index('contact_submissions_created_at_idx').on(t.createdAt),
    check('contact_name_len_check', sql `char_length(${t.name}) BETWEEN 1 AND 120`),
    check('contact_email_len_check', sql `char_length(${t.email}) BETWEEN 3 AND 254`),
    check('contact_subject_len_check', sql `char_length(${t.subject}) BETWEEN 1 AND 200`),
    check('contact_message_len_check', sql `char_length(${t.message}) BETWEEN 1 AND 5000`),
]);
export const courses = pgTable('courses', {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Maths'),
    tag: text('tag').notNull().default('Exam track'),
    format: text('format').notNull().default('Live & Recorded'),
    shortDescription: text('short_description').notNull(),
    description: text('description').notNull(),
    instructor: text('instructor').notNull().default('Swapnil Boruah'),
    priceInr: integer('price_inr').notNull(),
    originalPriceInr: integer('original_price_inr').notNull(),
    validityDays: integer('validity_days').notNull().default(30),
    thumbnailUrl: text('thumbnail_url'),
    isLive: boolean('is_live').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    viewsCount: integer('views_count').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [check('courses_validity_days_check', sql `${t.validityDays} BETWEEN 1 AND 3650`)]);
export const modules = pgTable('modules', {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
}, (t) => [unique('modules_course_title_unique').on(t.courseId, t.title)]);
export const lessons = pgTable('lessons', {
    id: uuid('id').defaultRandom().primaryKey(),
    moduleId: uuid('module_id')
        .notNull()
        .references(() => modules.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    title: text('title').notNull(),
    durationLabel: text('duration_label').notNull().default('Video lesson'),
    sortOrder: integer('sort_order').notNull().default(0),
    isFreePreview: boolean('is_free_preview').notNull().default(false),
    videoProvider: text('video_provider').notNull().default('bunny'),
    videoRef: text('video_ref'),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
    unique('lessons_course_external_id_unique').on(t.courseId, t.externalId),
    check('lessons_video_provider_check', sql `${t.videoProvider} IN ('bunny', 'youtube')`),
    check('lessons_youtube_preview_only_check', sql `${t.videoProvider} <> 'youtube' OR ${t.isFreePreview} = true`),
]);
export const notes = pgTable('notes', {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    moduleId: uuid('module_id').references(() => modules.id, { onDelete: 'set null' }),
    lessonId: uuid('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    storagePath: text('storage_path').notNull(),
    fileSize: integer('file_size'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
export const orders = pgTable('orders', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'restrict' }),
    razorpayOrderId: text('razorpay_order_id').notNull().unique(),
    amountPaise: integer('amount_paise').notNull(),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('created'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
    check('orders_status_check', sql `${t.status} IN ('created', 'paid', 'failed', 'refunded')`),
]);
export const payments = pgTable('payments', {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
        .notNull()
        .references(() => orders.id, { onDelete: 'cascade' }),
    razorpayPaymentId: text('razorpay_payment_id').notNull().unique(),
    razorpaySignature: text('razorpay_signature'),
    status: text('status').notNull(),
    method: text('method'),
    rawEvent: jsonb('raw_event'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
export const enrollments = pgTable('enrollments', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('active'),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
    unique('enrollments_user_course_unique').on(t.userId, t.courseId),
    check('enrollments_status_check', sql `${t.status} IN ('active', 'revoked')`),
]);
export const progress = pgTable('progress', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    lessonId: uuid('lesson_id')
        .notNull()
        .references(() => lessons.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    completed: boolean('completed').notNull().default(false),
    lastPositionSec: integer('last_position_sec').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [unique('progress_user_lesson_unique').on(t.userId, t.lessonId)]);
export const quizzes = pgTable('quizzes', {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    moduleId: uuid('module_id').references(() => modules.id, { onDelete: 'set null' }),
    lessonId: uuid('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    passMarkPct: integer('pass_mark_pct').notNull().default(60),
    maxAttempts: integer('max_attempts').notNull().default(3),
    isPublished: boolean('is_published').notNull().default(false),
});
export const questions = pgTable('questions', {
    id: uuid('id').defaultRandom().primaryKey(),
    quizId: uuid('quiz_id')
        .notNull()
        .references(() => quizzes.id, { onDelete: 'cascade' }),
    prompt: text('prompt').notNull(),
    options: jsonb('options').notNull(),
    correctIndex: integer('correct_index').notNull(),
    explanation: text('explanation'),
    sortOrder: integer('sort_order').notNull().default(0),
});
export const attempts = pgTable('attempts', {
    id: uuid('id').defaultRandom().primaryKey(),
    quizId: uuid('quiz_id')
        .notNull()
        .references(() => quizzes.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').notNull(),
    scorePct: integer('score_pct').notNull(),
    passed: boolean('passed').notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
});
export const courseMessages = pgTable('course_messages', {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
        .notNull()
        .references(() => profiles.id, { onDelete: 'cascade' }),
    senderRole: text('sender_role').notNull(),
    senderName: text('sender_name').notNull(),
    lessonTitle: text('lesson_title'),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [check('course_messages_sender_role_check', sql `${t.senderRole} IN ('student', 'admin')`)]);
export const webhookEvents = pgTable('webhook_events', {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: text('event_id').notNull().unique(),
    eventType: text('event_type').notNull(),
    payload: jsonb('payload').notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
});
export const auditLog = pgTable('audit_log', {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    meta: jsonb('meta'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
