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
        .refine((url) => url.startsWith('postgres://') || url.startsWith('postgresql://'), 'DATABASE_URL must be a valid Postgres connection string'),
    DATABASE_URL_UNPOOLED: z
        .string()
        .min(1)
        .refine((url) => url.startsWith('postgres://') || url.startsWith('postgresql://'), 'DATABASE_URL_UNPOOLED must be a valid Postgres connection string')
        .optional(),
    DIRECT_URL: z
        .string()
        .min(1)
        .refine((url) => url.startsWith('postgres://') || url.startsWith('postgresql://'), 'DIRECT_URL must be a valid Postgres connection string')
        .optional(),
});
let cached = null;
export function getEnv() {
    if (cached)
        return cached;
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
export function getReleaseInfo() {
    return {
        name: 'maths-with-swapnil-backend',
        version: process.env.APP_VERSION || '1.0.0',
        env: process.env.APP_ENV || process.env.NEON_BRANCH || process.env.NODE_ENV || 'development',
        commit: process.env.GIT_SHA || 'local',
        timestamp: new Date().toISOString(),
    };
}
