import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  APP_VERSION: z.string().min(1).default('1.0.0'),
  GIT_SHA: z.string().optional(),
  NEON_BRANCH: z.string().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (url) => url.startsWith('postgres://') || url.startsWith('postgresql://'),
      'DATABASE_URL must be a valid Postgres connection string'
    ),
  DATABASE_URL_UNPOOLED: z
    .string()
    .min(1)
    .refine(
      (url) => url.startsWith('postgres://') || url.startsWith('postgresql://'),
      'DATABASE_URL_UNPOOLED must be a valid Postgres connection string'
    )
    .optional(),
  DIRECT_URL: z
    .string()
    .min(1)
    .refine(
      (url) => url.startsWith('postgres://') || url.startsWith('postgresql://'),
      'DIRECT_URL must be a valid Postgres connection string'
    )
    .optional(),
  WP_DB_HOST: z.string().min(1).optional(),
  WP_DB_PORT: z.coerce.number().int().positive().max(65535).default(3306),
  WP_DB_USER: z.string().min(1).optional(),
  WP_DB_PASSWORD: z.string().min(1).optional(),
  WP_DB_NAME: z.string().min(1).optional(),
  WP_DB_PREFIX: z
    .string()
    .regex(/^[a-zA-Z0-9_]+$/, 'WP_DB_PREFIX may only contain letters, numbers, and underscores')
    .default('wp_'),
  WP_DB_SSL: z.enum(['true', 'false']).default('false'),
  WP_API_URL: z.string().url().optional(),
  WP_API_USER: z.string().min(1).optional(),
  WP_API_APP_PASSWORD: z.string().min(1).optional(),
  RAZORPAY_KEY_ID: z.string().min(1).optional(),
  RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1).optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  GOOGLE_REDIRECT_URI: z.string().url().optional(),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  GOOGLE_DRIVE_NOTES_FOLDER_ID: z.string().min(1).optional(),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().email().optional(),
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: z.string().min(1).optional(),
  NOTES_ALLOWED_EMAILS: z.string().optional(),
  NOTES_ALLOWED_DOMAINS: z.string().optional(),
  DISCORD_BOT_TOKEN: z.string().min(1).optional(),
  DISCORD_GUILD_ID: z.string().min(1).optional(),
  SMTP_HOST: z.string().min(1).default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().positive().max(65535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  BREVO_API_KEY: z.string().min(1).optional(),
  MAIL_FROM: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid backend environment configuration: ${details}`);
  }
  cached = parsed.data;
  return cached;
}

export type RazorpayConfig = {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  mode: 'live' | 'test';
};

export function getRazorpayConfig(): RazorpayConfig {
  const env = getEnv();
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET) {
    throw new Error(
      'Missing Razorpay configuration: set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET'
    );
  }
  return {
    keyId: env.RAZORPAY_KEY_ID,
    keySecret: env.RAZORPAY_KEY_SECRET,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
    mode: env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'test',
  };
}

export function getReleaseInfo() {
  return {
    name: 'maths-with-swapnil-backend',
    version: process.env.APP_VERSION || '1.0.0',
    env: process.env.APP_ENV || process.env.NEON_BRANCH || process.env.NODE_ENV || 'development',
    commit: process.env.GIT_SHA || 'local',
    timestamp: new Date().toISOString(),
  };
}
