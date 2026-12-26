# Maths With Swapnil — Backend

Standalone backend workspace using **Neon Postgres**, **Drizzle ORM**, **Zod**, and **TypeScript**.

## Structure

- `.env.example` — Environment template (`DATABASE_URL`, `DIRECT_URL`, `APP_ENV`, `APP_VERSION`, `GIT_SHA`, `PORT`, `CORS_ORIGIN`).
- `drizzle.config.ts` — Drizzle Kit configuration (uses `DIRECT_URL` for migrations).
- `src/env.ts` — Zod-validated environment config & `getReleaseInfo()`.
- `src/db/schema.ts` — Full relational schema (`profiles`, `courses`, `modules`, `lessons`, `notes`, `orders`, `payments`, `enrollments`, `progress`, `quizzes`, `questions`, `attempts`, `course_messages`, `audit_log`).
- `src/db/index.ts` — Neon serverless HTTP client wrapped with Drizzle.
- `src/db/seed.ts` — Idempotent seed script for `ADRE Maths Course` + `ADRE Basic Mathematics Class` + all 52 lessons (`c1`–`c52`).
- `src/server.ts` — HTTP server exposing `GET /api/health` and `GET /api/release`.

## Setup

```bash
cd backend
npm install
cp .env.example .env
# Fill in your Neon staging/production DATABASE_URL (pooled) and DIRECT_URL (direct)
```

## Database Commands

```bash
npm run db:generate   # Generate SQL migration files in ./drizzle
npm run db:migrate    # Apply pending migrations using DIRECT_URL
npm run db:seed       # Seed ADRE Maths Course + 52 lessons (idempotent)
npm run db:check      # Check migration consistency
```

## Verify Endpoints

```bash
npm run build
npm start
# GET http://localhost:4000/api/health
# GET http://localhost:4000/api/release
```
