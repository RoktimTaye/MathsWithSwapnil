# Backend Integration Guide — Maths With Swapnil

This repository currently contains **only the frontend UI/UX** (Next.js App Router, React, TypeScript, Tailwind CSS, GSAP, Framer Motion). This guide gives a backend developer everything needed to connect **Auth, Paid Courses, Video, Notes, Quizzes, Course Chatbots, and Admin Analytics** without changing the existing frontend design system.

---

## 1. Frontend Touchpoints to Wire Up

| Area | Current Frontend File | Backend Integration Needed |
| --- | --- | --- |
| Course & FAQ data | `src/content/site.ts` | Replace static `subjects` / `faqItems` reads with Supabase Postgres queries |
| Course grid & sorting | `src/components/CourseCardGrid.tsx` | Fetch published courses & real enrollment/view counts |
| Course detail page | `src/app/courses/[slug]/page.tsx` | Switch from static params to dynamic SSR; wire `Enroll` button to Razorpay checkout |
| Student login | `src/components/LoginPortal.tsx`, `src/app/login/page.tsx` | Replace preview form state with Supabase Auth (Email/Password + Google OAuth + Reset + `returnTo`) |
| Enrolled player *(to add)* | `src/app/learn/[slug]/page.tsx` | Protected course player (Bunny Stream / YouTube preview, PDF notes, progress, quizzes, course chatbot) |
| Admin dashboard *(to add)* | `src/app/admin/**` | Protected admin routes (CRUD courses/modules/lessons/notes/quizzes, sales & learning analytics, CSV export, audit log) |

---

## 2. Recommended Architecture

| Concern | Choice | Notes |
| --- | --- | --- |
| Auth, DB, File Storage | **Supabase** (Auth, Postgres, Storage, RLS) | Enforce access rules in RLS + server handlers |
| Server Logic | **Next.js Route Handlers** (`src/app/api/...`) | Supported directly by the current Next.js App Router setup |
| Payments | **Razorpay Standard Checkout** | Server creates order from DB price; verify HMAC-SHA256 signature & raw-body webhooks |
| Paid Video | **Bunny Stream** (embed token auth) | Generate short-lived embed tokens on the server for enrolled users only |
| Free Previews | **YouTube Embed** | Allowed **only** on `is_free_preview = true` lessons (never on paid lessons) |
| Vector Search | **Supabase `pgvector`** | `chunks(course_id, embedding vector(1024))` filtered strictly by `course_id` |
| LLM & Embeddings | **Qwen** via `LLMProvider` + `EmbeddingProvider` | Local: Ollama (`qwen3.5:4b` or `9b` + `qwen3-embedding:0.6b`); Production: hosted Qwen API |

---

## 3. Database Schema (Supabase Postgres + `pgvector`)

Create migrations in `supabase/migrations/` with these tables and **Row Level Security (RLS)** enabled on all tables:

1. `profiles` — `id` (PK → `auth.users`), `email`, `full_name`, `role` (`'student' | 'admin'`, default `'student'`, **never writable by client**), `last_active_at`, `created_at`
2. `courses` — `id`, `slug` (unique), `title`, `short_description`, `description`, `instructor`, `price_inr`, `original_price_inr`, `thumbnail_url`, `is_live`, `is_published`, `bot_name`, `bot_instructions`, `created_at`, `updated_at`
3. `modules` — `id`, `course_id` (FK), `title`, `sort_order`
4. `lessons` — `id`, `module_id` (FK), `course_id` (FK), `title`, `duration_label`, `sort_order`, `is_free_preview`, `video_provider` (`'bunny' | 'youtube'`), `video_ref`, `transcript_text`, `is_published`
   - **Check constraint:** `video_provider <> 'youtube' OR is_free_preview = true`
5. `notes` — `id`, `course_id` (FK), `module_id` (FK nullable), `lesson_id` (FK nullable), `title`, `storage_path`, `file_size`, `indexed_at`, `created_at`
6. `orders` — `id`, `user_id` (FK), `course_id` (FK), `razorpay_order_id` (unique), `amount_paise`, `currency` (`'INR'`), `status` (`'created' | 'paid' | 'failed' | 'refunded'`), `created_at`
7. `payments` — `id`, `order_id` (FK), `razorpay_payment_id` (unique), `razorpay_signature`, `status`, `method`, `raw_event` (`jsonb`), `created_at`
8. `enrollments` — `id`, `user_id` (FK), `course_id` (FK), `order_id` (FK), `status` (`'active' | 'revoked'`), `enrolled_at`, unique `(user_id, course_id)`
9. `progress` — `id`, `user_id` (FK), `lesson_id` (FK), `course_id` (FK), `completed`, `last_position_sec`, `updated_at`, unique `(user_id, lesson_id)`
10. `quizzes` — `id`, `course_id` (FK), `module_id` (FK nullable), `lesson_id` (FK nullable), `title`, `pass_mark_pct`, `max_attempts`, `is_published`
11. `questions` — `id`, `quiz_id` (FK), `prompt`, `options` (`jsonb`), `correct_index`, `explanation`, `sort_order` (**RLS: hidden from students; graded server-side only**)
12. `attempts` — `id`, `quiz_id` (FK), `user_id` (FK), `answers` (`jsonb`), `score_pct`, `passed`, `submitted_at`
13. `chunks` — `id`, `course_id` (FK), `note_id` (FK nullable), `lesson_id` (FK nullable), `source_title`, `page_number`, `content`, `embedding` (`vector(1024)`)
14. `chat_sessions` — `id`, `user_id` (FK), `course_id` (FK), `created_at`
15. `chat_messages` — `id`, `session_id` (FK), `role` (`'user' | 'assistant'`), `content`, `citations` (`jsonb`), `unanswered` (`boolean`), `created_at`
16. `audit_log` — `id`, `actor_id` (FK), `action`, `entity_type`, `entity_id`, `meta` (`jsonb`), `created_at`

---

## 4. Access Rules (Enforce on Server + RLS)

- **Visitor:** Public marketing pages and course overview only. Never return paid `video_ref`, PDF signed URLs, quiz answers, or chat endpoints.
- **Logged-in, not enrolled:** Can initiate Razorpay checkout for a course. No paid lessons, notes, quiz, or course chatbot.
- **Enrolled (`enrollments.status = 'active'`):** Access lessons, short-lived Bunny embed tokens, short-lived Supabase Storage signed PDF URLs, progress, quizzes, and chatbot **for that `course_id` only**.
- **Admin (`profiles.role = 'admin'`):** Access `/admin` and `/api/admin/*`. Role is set only via database/migration, never from client payloads.

---

## 5. API Route Contracts (`src/app/api/`)

- `GET /api/auth/callback` — Supabase OAuth & email confirmation callback
- `POST /api/razorpay/order` — Auth required; reads `price_inr` from DB `courses`, creates Razorpay order + `orders` row
- `POST /api/razorpay/verify` — Verifies HMAC-SHA256 `razorpay_signature`; grants `enrollments` on capture
- `POST /api/razorpay/webhook` — Verifies `x-razorpay-signature` against raw body; idempotent on `payment.captured` and revokes enrollment on `refund.processed`
- `GET /api/learn/[slug]/lesson/[lessonId]` — Verifies enrollment; returns signed Bunny embed URL or YouTube preview ID
- `GET /api/learn/[slug]/notes/[noteId]` — Verifies enrollment; returns short-lived signed Storage URL
- `POST /api/learn/[slug]/progress` — Upserts `progress` (`completed`, `last_position_sec`)
- `POST /api/learn/[slug]/quiz/[quizId]/submit` — Enforces `max_attempts`, grades on server, returns score & explanations without exposing answers beforehand
- `POST /api/learn/[slug]/chat` — Verifies enrollment, rate-limits, embeds query with `qwen3-embedding:0.6b`, retrieves `chunks` filtered by `course_id`, streams reply with lesson/page citations, and logs `unanswered` queries
- `POST /api/admin/**` — Admin-only CRUD for courses/modules/lessons/notes (triggers PDF chunking + embedding), quizzes (`Draft with Qwen`), analytics queries, CSV export, and `audit_log` writes

---

## 6. Environment Variables (`.env.example`)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Razorpay
NEXT_PUBLIC_RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# Bunny Stream (Paid Lessons)
BUNNY_STREAM_LIBRARY_ID=
BUNNY_STREAM_TOKEN_AUTH_KEY=

# AI (Local Ollama vs Hosted Qwen in Production)
LLM_PROVIDER=ollama # ollama | qwen
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=qwen3.5:4b
OLLAMA_EMBED_MODEL=qwen3-embedding:0.6b
QWEN_API_BASE_URL=
QWEN_API_KEY=
QWEN_CHAT_MODEL=
QWEN_EMBED_MODEL=
```

---

## 7. Seed Course Reference

When seeding the initial course (`ADRE Maths Course`):
- **Title:** `ADRE Maths Course`
- **Price:** `₹499` (original `₹699`)
- **Instructor:** `Swapnil Boruah`
- **Module:** `ADRE Basic Mathematics Class` (52 lessons covering Number System, Classification of Numbers, Rational Numbers, Divisibility Rules, Factorization, Algebra / Polynomials / Quadratic Equations, AP Series, PYQ Solving, Profit & Loss, Ratio & Proportion, SI & CI, Geometry, Lines & Angles, Triangles, Circles, Surface Area & Volume, and Partnership Problems)
