import {
  boolean,
  index,
  int,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
  text,
} from 'drizzle-orm/mysql-core';

const WP_PREFIX = process.env.WP_DB_PREFIX || 'wp_';
const t = (name: string) => `${WP_PREFIX}${name}`;

export const sessions = mysqlTable(
  t('sessions'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ]
);

export const courses = mysqlTable(
  t('courses'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    slug: varchar('slug', { length: 191 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    category: varchar('category', { length: 100 }).notNull().default('Maths'),
    tag: varchar('tag', { length: 100 }).notNull().default('Exam track'),
    format: varchar('format', { length: 100 }).notNull().default('Live & Recorded'),
    shortDescription: text('short_description').notNull(),
    description: text('description').notNull(),
    instructor: varchar('instructor', { length: 191 }).notNull().default('Swapnil Boruah'),
    priceInr: int('price_inr').notNull(),
    originalPriceInr: int('original_price_inr').notNull(),
    validityDays: int('validity_days').notNull().default(30),
    thumbnailUrl: text('thumbnail_url'),
    isLive: boolean('is_live').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    viewsCount: int('views_count').notNull().default(0),
    sortOrder: int('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('courses_slug_unique').on(table.slug)]
);

export const modules = mysqlTable(
  t('modules'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    courseId: varchar('course_id', { length: 36 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    sortOrder: int('sort_order').notNull().default(0),
  },
  (table) => [index('modules_course_id_idx').on(table.courseId)]
);

export const lessons = mysqlTable(
  t('lessons'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    moduleId: varchar('module_id', { length: 36 }).notNull(),
    courseId: varchar('course_id', { length: 36 }).notNull(),
    externalId: varchar('external_id', { length: 191 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    durationLabel: varchar('duration_label', { length: 100 }).notNull().default('Video lesson'),
    sortOrder: int('sort_order').notNull().default(0),
    isFreePreview: boolean('is_free_preview').notNull().default(false),
    videoProvider: varchar('video_provider', { length: 32 }).notNull().default('bunny'),
    videoRef: text('video_ref'),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lessons_course_id_idx').on(table.courseId)]
);

export const notes = mysqlTable(
  t('notes'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    courseId: varchar('course_id', { length: 36 }).notNull(),
    moduleId: varchar('module_id', { length: 36 }),
    lessonId: varchar('lesson_id', { length: 36 }),
    title: varchar('title', { length: 255 }).notNull(),
    storagePath: text('storage_path').notNull(),
    fileSize: int('file_size'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notes_course_id_idx').on(table.courseId)]
);

export const orders = mysqlTable(
  t('orders'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    courseId: varchar('course_id', { length: 36 }).notNull(),
    razorpayOrderId: varchar('razorpay_order_id', { length: 191 }).notNull(),
    amountPaise: int('amount_paise').notNull(),
    currency: varchar('currency', { length: 10 }).notNull().default('INR'),
    status: varchar('status', { length: 32 }).notNull().default('created'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('orders_razorpay_order_id_unique').on(table.razorpayOrderId),
    index('orders_user_id_idx').on(table.userId),
  ]
);

export const progress = mysqlTable(
  t('progress'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    lessonId: varchar('lesson_id', { length: 36 }).notNull(),
    courseId: varchar('course_id', { length: 36 }).notNull(),
    completed: boolean('completed').notNull().default(false),
    lastPositionSec: int('last_position_sec').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('progress_user_lesson_unique').on(table.userId, table.lessonId)]
);

export const quizzes = mysqlTable(
  t('quizzes'),
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    courseId: varchar('course_id', { length: 36 }).notNull(),
    moduleId: varchar('module_id', { length: 36 }),
    lessonId: varchar('lesson_id', { length: 36 }),
    title: varchar('title', { length: 255 }).notNull(),
    passMarkPct: int('pass_mark_pct').notNull().default(60),
    maxAttempts: int('max_attempts').notNull().default(3),
    isPublished: boolean('is_published').notNull().default(false),
  },
  (table) => [index('quizzes_course_id_idx').on(table.courseId)]
);
