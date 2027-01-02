# Maths With Swapnil — Frontend & Backend Integration + Live Deployment Guide

This guide documents:
1. **What was built & changed in `dev-frontend` and `dev-backend`**
2. **How WordPress MasterStudy LMS is connected (read-only over HTTPS)**
3. **What remains in `localStorage` vs. Neon Postgres**
4. **Step-by-step checklist for Live Deployment & Domain Cutover**

---

## 1. Summary of Changes (`dev-frontend` + `dev-backend`)

### A. Backend (`dev-backend` — Node.js + Drizzle ORM + Neon Postgres)
- **WordPress REST API Client (`backend/src/lib/wordpress.ts`):**
  - Connects to WordPress MasterStudy LMS (`WP_API_URL`, `WP_API_USER`, `WP_API_APP_PASSWORD`) over HTTPS using Basic Auth with a WordPress Application Password (no MySQL port `3306` required; zero writes to WordPress).
  - Fetches published courses (`/wp-json/masterstudy-lms/v2/all-courses`), course settings/thumbnails (`/courses/:id/settings`), curriculum sections & materials (`/courses/:id/curriculum`), lesson details/videos/notes/PDFs (`/lessons/:id`), and quizzes (`/quizzes/:id`) with a 60-second in-memory cache.
  - Decodes math HTML entities (`&minus;`, `&times;`, `&divide;`, `&plusmn;`, etc.) cleanly.
- **Neon Postgres (`backend/src/db/schema.ts`):**
  - Stores app/user tables: `profiles`, `sessions`, `orders`, `payments`, `enrollments`, `course_messages`, `contact_submissions`, `webhook_events`, `audit_log`, `questions`, `attempts`, and `password_reset_tokens`.
  - Cross-system WordPress IDs (`course_id`, `order_id`, `quiz_id`) are stored as `text`.
- **Auth & Payments (`backend/src/lib/auth.ts`, `backend/src/routes/auth.ts`, `backend/src/routes/payments.ts`):**
  - `HttpOnly` cookie sessions (`mws_session`) in Neon Postgres + server-side RBAC (`student` / `admin`).
  - Razorpay Orders API (`POST /api/payments/create-order`), HMAC-SHA256 verification (`POST /api/payments/verify`), idempotent webhooks (`POST /api/webhooks/razorpay`), and 30-day access checks (`GET /api/subscription/status`).

### B. Frontend (`dev-frontend` — Next.js 16.4.5 + React 19 + Tailwind CSS v4)
- **Live Course Data (`src/lib/api.ts`, `src/lib/courses.ts`):**
  - `coursesApi.list()`, `coursesApi.getBySlug(slug)`, and `coursesApi.getLesson(slug, lessonId)` fetch live WordPress course data via the backend (`credentials: 'include'`, `cache: 'no-store'`).
  - `src/content/site.ts` has `subjects = []` (no hardcoded course catalog); `CourseCardGrid.tsx`, `app/courses/[slug]/page.tsx`, `app/learn/[slug]/page.tsx`, `LoginPortal.tsx`, and `AdminDashboard.tsx` all read live courses from the backend.
- **Course Detail & Enrollment (`src/app/courses/[slug]/page.tsx`, `src/components/EnrollButton.tsx`):**
  - Shows **Enroll Now** when not enrolled (no un-enrolled player bypass button) and **Go to Course** + remaining days when enrolled.
- **Course Player (`src/components/CoursePlayer.tsx`):**
  - Borderless 2-column LMS workspace on pure white (`#ffffff`) in Day mode and pure black (`#000000`) in Dark mode with `#adff2f` LMS green tokens in `src/app/tokens.css`.
  - Top workspace tabs: **Video Lesson** (YouTube embeds + `"No video in this section"` fallback), **Notes PDF** (WordPress lesson notes & attached PDFs), **Practice Quiz** (`Quiz | Score` toggle, `Finish Quiz`, `A`–`D` 2×2 option cards, score review), and **Course Messenger** (`CourseChatPanel` + `FoldSend`).
  - Right sidebar: **Lesson Plan** with `Play` / `Playing` / `Quiz` / `Locked` status pills.
- **Admin Dashboard (`src/components/AdminDashboard.tsx`, `src/app/adminswapnil/page.tsx`):**
  - Protected by server-verified `admin` role (`authApi.me()` / `authApi.login()`) and wired to live WordPress courses, lecture counts, and course messenger channels.
- **Image & Redirect Config (`frontend/next.config.ts`):**
  - `images: { unoptimized: true }` for direct browser loading of WordPress media (`wp-content/uploads/...`).
  - `trailingSlash: false`, legacy WordPress 301 redirects, and security headers (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).

---

## 2. Current `localStorage` vs. Database State

- **Keep in `localStorage`:** `theme` (`day` / `dark` mode preference in `src/app/layout.tsx` and `animated-theme-toggler.tsx`), and lesson completion checkboxes (`mws-progress-<slug>` in `src/components/CoursePlayer.tsx`).
- **Already persisted in Neon Postgres APIs:** Student ↔ Admin Course Messenger (`course_messages` + `discord_threads` via `/api/courses/:slug/messages`).

---

## 3. Live Deployment Runbook (When Going Live)

### Step 1: Rotate Exposed Credentials & Back Up WordPress
1. **Rotate WordPress MySQL user password** in cPanel → MySQL Databases (and update `wp-config.php` on WordPress).
2. **Revoke & regenerate the WordPress Application Password** in WP Admin → Users → Profile → Application Passwords.
3. Take a full offline `.wpress` backup of WordPress using **All-in-One WP Migration**.

### Step 2: Keep WordPress on a Subdomain (Headless LMS)
1. Move or alias your WordPress admin to **`https://cms.mathswithswapnil.com`** (so Swapnil can continue publishing courses, lessons, PDFs, and quizzes in MasterStudy without affecting the Next.js frontend on `mathswithswapnil.com`).
2. Run a WordPress URL search-replace (e.g. `wp search-replace https://mathswithswapnil.com https://cms.mathswithswapnil.com --skip-columns=guid`) before DNS cutover so stored `wp-content/uploads/` PDF, lesson, and image URLs in content and options resolve to `cms.mathswithswapnil.com` without mutating `guid` values.
3. Update `WP_API_URL=https://cms.mathswithswapnil.com` in your backend production environment.

### Step 3: Deploy Backend (`dev-backend`)
Deploy `backend/` to your Node host (e.g., Render / Railway / VPS) with:
- Build command: `npm ci --include=dev && npm run build`
- Pre-deploy / schema setup (on an empty Neon database before accepting traffic): `npm run db:push` (or `npx drizzle-kit push`) using `DATABASE_URL` / `DATABASE_URL_UNPOOLED`
  - **Admin account bootstrap:** `backend/src/db/seed.ts` does not create an admin account. After pushing the schema, sign up/sign in once with the instructor account and promote it in Neon (`UPDATE profiles SET role = 'admin' WHERE lower(email) = '<admin-email>';`) so `/adminswapnil` checks pass.
  - **Existing WordPress student enrollments:** Subscription and course-access checks read Neon `enrollments` only (not WordPress MasterStudy tables). Unexpired MasterStudy enrollments do **not** automatically preserve access after cutover — before accepting live traffic, migrate active students into Neon `enrollments` preserving each enrollment's **original expiry** (using one CSV row per student–course pair — normalize multi-course `course_ids` into separate rows and correct per-enrollment expiry dates rather than relying on a single bulk duration or 30-day default — or run a database migration that preserves every active enrollment and its expiry).
- Start command: `npm start`
- **Production Environment Variables (never commit to git):**
  - `NODE_ENV=production`
  - `PORT=4000`
  - `CORS_ORIGIN=https://mathswithswapnil.com,https://www.mathswithswapnil.com` (or redirect `www` → apex in Vercel before API requests)
  - `DATABASE_URL` (Neon production pooled URL) and `DATABASE_URL_UNPOOLED` (for migrations)
  - `WP_API_URL=https://cms.mathswithswapnil.com`
  - `WP_API_USER=<wp-admin-username>`
  - `WP_API_APP_PASSWORD=<newly-rotated-app-password>`
  - `RAZORPAY_KEY_ID=rzp_live_...`
  - `RAZORPAY_KEY_SECRET=<live-secret>`
  - `RAZORPAY_WEBHOOK_SECRET=<live-webhook-secret>`
  - `FRONTEND_URL=https://mathswithswapnil.com`
  - `GOOGLE_CLIENT_ID=<oauth-client-id>`
  - `GOOGLE_CLIENT_SECRET=<oauth-client-secret>`
  - `GOOGLE_REDIRECT_URI=https://api.mathswithswapnil.com/api/auth/google/callback`
  - `GOOGLE_DRIVE_NOTES_FOLDER_ID=<restricted-drive-folder-id>`
  - `GOOGLE_SERVICE_ACCOUNT_EMAIL=<service-account-email>`
  - `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="<rotated-private-key-with-\n-escapes>"`
  - `NOTES_ALLOWED_EMAILS=<comma-separated-approved-emails>` (optional; enrolled students & admins also have access)
  - `NOTES_ALLOWED_DOMAINS=<comma-separated-domains>` (optional)
  - `BREVO_API_KEY=<brevo-transactional-api-key>` (required for HTTPS email OTP delivery on Render Free Tier) or `SMTP_USER=<brevo-smtp-login>` + `SMTP_PASS=<brevo-smtp-key>`, plus `MAIL_FROM=Maths With Swapnil <boruahswapnil30@gmail.com>` (see [deployment.md](../deployment.md) for full Brevo sender verification steps)
- Point Razorpay Dashboard Webhook URL to `https://api.mathswithswapnil.com/api/webhooks/razorpay` (using your live webhook secret).
- In **Google Cloud Console**:
  - Add `https://api.mathswithswapnil.com/api/auth/google/callback` to **Authorized redirect URIs** and `https://mathswithswapnil.com` to **Authorized JavaScript origins**, then publish the OAuth consent screen.
  - Rotate/generate a fresh Service Account JSON key before production and place `GOOGLE_DRIVE_NOTES_FOLDER_ID` inside a **Google Shared Drive** with **Content Manager / Editor** access for the service account (or use a delegated human identity; personal My Drive folders lack service-account storage quota for Admin uploads — see [deployment.md](../deployment.md)).

### Step 4: Deploy Frontend (`dev-frontend`)
Deploy `frontend/` to Vercel (root directory: `frontend`) with:
- **Production Environment Variables:**
  - `NEXT_PUBLIC_API_URL=https://api.mathswithswapnil.com`
  - `NEXT_PUBLIC_SITE_URL=https://mathswithswapnil.com`

### Step 5: DNS Cutover & Post-Launch Verification
1. Verify email DNS records (`MX`, `SPF`, `DKIM`, `DMARC`) are preserved before changing `A` / `CNAME` records.
2. Point `mathswithswapnil.com` and `www.mathswithswapnil.com` to Vercel (with `www` redirecting to apex `https://mathswithswapnil.com` in Vercel Domains), and `api.mathswithswapnil.com` to your backend host.
3. Verify live smoke checks:
   - `GET https://api.mathswithswapnil.com/api/health` → `200 OK` (`db: connected`)
   - `GET https://api.mathswithswapnil.com/api/courses` → returns published MasterStudy courses
   - `GET https://api.mathswithswapnil.com/api/notes` (signed out) → `401 Unauthorized`
   - Test Google OAuth login, `/courses/[slug]`, Razorpay live checkout, `/learn/[slug]` playback, `/notes` + `/notes/[id]` watermarked PDF viewer, and `/adminswapnil` PDF upload/delete.
4. Submit `https://mathswithswapnil.com/sitemap.xml` in Google Search Console.
