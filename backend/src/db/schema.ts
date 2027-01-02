import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('student'),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check('profiles_role_check', sql`${t.role} IN ('student', 'admin')`)]
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('sessions_user_id_idx').on(t.userId),
    index('sessions_expires_at_idx').on(t.expiresAt),
  ]
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('password_reset_tokens_user_id_idx').on(t.userId),
    index('password_reset_tokens_expires_at_idx').on(t.expiresAt),
  ]
);

export const contactSubmissions = pgTable(
  'contact_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    ipAddress: text('ip_address').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('contact_submissions_created_at_idx').on(t.createdAt),
    check('contact_name_len_check', sql`char_length(${t.name}) BETWEEN 1 AND 120`),
    check('contact_email_len_check', sql`char_length(${t.email}) BETWEEN 3 AND 254`),
    check('contact_subject_len_check', sql`char_length(${t.subject}) BETWEEN 1 AND 200`),
    check('contact_message_len_check', sql`char_length(${t.message}) BETWEEN 1 AND 5000`),
  ]
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    razorpayOrderId: text('razorpay_order_id').notNull().unique(),
    amountPaise: integer('amount_paise').notNull(),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('created'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check('orders_status_check', sql`${t.status} IN ('created', 'paid', 'failed', 'refunded')`)]
);

export const payments = pgTable('payments', {
  id: uuid('id').defaultRandom().primaryKey(),
  // References WordPress MySQL orders.id (no cross-DB foreign key)
  orderId: text('order_id').notNull(),
  razorpayPaymentId: text('razorpay_payment_id').notNull().unique(),
  razorpaySignature: text('razorpay_signature'),
  status: text('status').notNull(),
  method: text('method'),
  rawEvent: jsonb('raw_event'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    // References WordPress MySQL courses.id and orders.id (no cross-DB foreign keys)
    courseId: text('course_id').notNull(),
    orderId: text('order_id'),
    status: text('status').notNull().default('active'),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique('enrollments_user_course_unique').on(t.userId, t.courseId),
    check('enrollments_status_check', sql`${t.status} IN ('active', 'revoked')`),
  ]
);

export const questions = pgTable('questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  // References WordPress MySQL quizzes.id (no cross-DB foreign key)
  quizId: text('quiz_id').notNull(),
  prompt: text('prompt').notNull(),
  options: jsonb('options').notNull(),
  correctIndex: integer('correct_index').notNull(),
  explanation: text('explanation'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const attempts = pgTable('attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  // References WordPress MySQL quizzes.id (no cross-DB foreign key)
  quizId: text('quiz_id').notNull(),
  userId: uuid('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  answers: jsonb('answers').notNull(),
  scorePct: integer('score_pct').notNull(),
  passed: boolean('passed').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
});

export const courseMessages = pgTable(
  'course_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // References WordPress MySQL courses.id (no cross-DB foreign key)
    courseId: text('course_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    senderRole: text('sender_role').notNull(),
    senderName: text('sender_name').notNull(),
    lessonTitle: text('lesson_title'),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check('course_messages_sender_role_check', sql`${t.senderRole} IN ('student', 'admin')`)]
);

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

export const courseNotes = pgTable(
  'course_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    driveFileId: text('drive_file_id').notNull().unique(),
    courseSlug: text('course_slug').notNull(),
    folderName: text('folder_name').notNull(),
    title: text('title').notNull(),
    pageCount: integer('page_count'),
    pdfData: text('pdf_data'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('course_notes_slug_idx').on(t.courseSlug)]
);

export const discordThreads = pgTable(
  'discord_threads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: text('course_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    channelId: text('channel_id').notNull(),
    threadId: text('thread_id').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique('discord_threads_course_student_unique').on(t.courseId, t.studentId)]
);

export const courseSettings = pgTable('course_settings', {
  courseId: text('course_id').primaryKey(),
  enrollEnabled: boolean('enroll_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
