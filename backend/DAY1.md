# Day 1 — Backend Foundation Documentation

**Project:** Maths With Swapnil  
**Folder:** `backend/` (standalone backend workspace; frontend untouched)  
**Date:** 2026-12-26  
**Status:** Complete & Verified  

---

## 1. Summary of Completed Work

- Provisioned **Neon Postgres** with two isolated branches: **`production`** and **`staging`**.
- Configured environment template (`.env.example`) and Zod runtime validator (`src/env.ts`).
- Built **14-table relational schema** using Drizzle ORM (`src/db/schema.ts`) and Neon serverless client (`src/db/index.ts`).
- Generated versioned SQL migration (`drizzle/0000_famous_captain_flint.sql`) and applied it to **both** `production` and `staging`.
- Created **idempotent seed script** (`src/db/seed.ts`) and seeded **`ADRE Maths Course`** + **52 lessons** (`c1`–`c52`) into **both** branches.
- Implemented standalone HTTP server (`src/server.ts`) exposing **`GET /api/health`** and **`GET /api/release`**.
- Verified TypeScript typecheck, production build, double-seed idempotency, and live API endpoint responses.

---

## 2. Neon Database Provisioning

- **Project:** `Math With Swapnil` (`billowing-bar-04752758`)
- **Organization:** `org-raspy-breeze-16516996`
- **Branches:**
  - **`production`** (`br-morning-smoke-brzv4l0u`) — active branch in `backend/.neon` and `backend/.env.local`.
  - **`staging`** (`br-frosty-pine-brsqpbd4`) — branched from `production` via `neon checkout staging --create` (`neon.ts` TTL policy applied).
- **MCP & Skills:** Installed for Antigravity and Gemini CLI during `neon init`.
- **Switch active local branch:**
  ```powershell
  cd backend
  neon checkout staging      # switch .env.local to staging
  neon checkout production   # switch .env.local back to production
  ```

---

## 3. File Structure (`backend/`)

| File | Purpose |
| --- | --- |
| `package.json` | Dependencies (`@neondatabase/serverless`, `drizzle-orm`, `zod`, `dotenv`, `drizzle-kit`, `tsx`, `typescript`) and npm scripts |
| `tsconfig.json` | Strict TypeScript config (`NodeNext`, outputs to `dist/`) |
| `.env.example` | Safe committed env template (no real secrets) |
| `.env.local` | Auto-managed local Neon env vars (**gitignored**, never commit) |
| `.neon` / `neon.ts` | Neon project/branch link and policy config |
| `drizzle.config.ts` | Drizzle Kit config (loads `.env.local`, uses `DATABASE_URL_UNPOOLED` / `DIRECT_URL`) |
| `drizzle/0000_famous_captain_flint.sql` | Generated SQL migration creating all 14 tables & constraints |
| `src/env.ts` | Zod environment validation + safe `getReleaseInfo()` |
| `src/db/schema.ts` | Full relational schema with FKs, unique keys, and check constraints |
| `src/db/index.ts` | Neon serverless HTTP client wrapped with Drizzle |
| `src/db/seed.ts` | Idempotent upsert seed for `ADRE Maths Course` + 52 lessons |
| `src/server.ts` | HTTP server exposing `GET /api/health` and `GET /api/release` |
| `README.md` | Quick-start setup and CLI reference |

---

## 4. Database Schema (14 Tables)

`profiles`, `courses`, `modules`, `lessons`, `notes`, `orders`, `payments`, `enrollments`, `progress`, `quizzes`, `questions`, `attempts`, `course_messages`, `audit_log`.

**Key Integrity Constraints:**
- `profiles_role_check`: `role IN ('student', 'admin')`
- `lessons_course_external_id_unique`: unique `(course_id, external_id)`
- `lessons_video_provider_check`: `video_provider IN ('bunny', 'youtube')`
- `lessons_youtube_preview_only_check`: `video_provider <> 'youtube' OR is_free_preview = true`
- `orders_status_check`: `status IN ('created', 'paid', 'failed', 'refunded')`
- `enrollments_user_course_unique`: unique `(user_id, course_id)`
- `progress_user_lesson_unique`: unique `(user_id, lesson_id)`
- `course_messages_sender_role_check`: `sender_role IN ('student', 'admin')`

---

## 5. Seed Data Reference

Data was sourced 1:1 from the frontend:
- Course details from `src/content/site.ts` (`slug = 'adre'`, `title = 'ADRE Maths Course'`, `price = ₹499`, `originalPrice = ₹699`, `views = 410`, `isLive = true`).
- 52 lessons from `src/content/adre-lessons.ts` (`c1`–`c52`, with `c12` and `c13` marked `isFreePreview = true`).

**SQL Verification Query (run in Neon SQL Editor on either branch):**
```sql
SELECT
  (SELECT count(*) FROM courses WHERE slug = 'adre') AS courses,
  (SELECT count(*) FROM modules) AS modules,
  (SELECT count(*) FROM lessons) AS lessons;
```
Expected result on **both** `staging` and `production`: **`1 | 1 | 52`**.

---

## 6. API Endpoints

- **`GET /api/health`**
  - Runs `SELECT 1` against Neon Postgres.
  - `200 OK`:
    ```json
    {
      "status": "ok",
      "db": "connected",
      "latencyMs": 412,
      "timestamp": "2026-12-26T04:30:08.343Z"
    }
    ```
  - `503 Service Unavailable` if DB is unreachable (no secrets or stack traces leaked).
- **`GET /api/release`**
  - `200 OK`:
    ```json
    {
      "name": "maths-with-swapnil-backend",
      "version": "1.0.0",
      "env": "production",
      "commit": "local",
      "timestamp": "2026-12-26T04:30:08.489Z"
    }
    ```

---

## 7. Scripts & Commands

```powershell
cd backend
npm run db:generate   # Generate SQL migration from schema.ts
npm run db:migrate    # Apply pending migrations using unpooled/direct URL
npm run db:seed       # Run idempotent ADRE + 52 lessons seed
npm run db:check      # Check migration consistency
npm run typecheck     # TypeScript check (0 errors)
npm run build         # Compile to dist/ (0 errors)
npm start             # Start HTTP server on PORT (default 4000)
```

---

## 8. Notes & Security Reminders

- **Never commit `.env.local`** (already ignored by `.gitignore`). For deployed staging/production hosting, configure `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `APP_ENV`, `APP_VERSION`, `CORS_ORIGIN`, etc. in the host's Environment Variables / Secrets dashboard.
- **Do not run `npm audit fix --force`** in `backend/`: the 4 moderate `esbuild` warnings come from `drizzle-kit` (dev-only CLI) and `--force` would downgrade `drizzle-kit` to `0.18.1` (breaking change).
- **Next Steps (Day 2+):** Authentication (signup/login/session), course catalog APIs, enrollment & Razorpay checkout, protected video/PDF player APIs, progress & quiz grading, and Course Messenger endpoints.
