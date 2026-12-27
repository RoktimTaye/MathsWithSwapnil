# Maths With Swapnil — Frontend Guide, WordPress Integration & Removing Cached Course Data

This guide documents:
1. **What changes were made in `frontend/`**
2. **Where static / `localStorage` cached course data currently lives and how to remove it**
3. **How to connect a WordPress backend (headless WordPress + LMS/WooCommerce + Razorpay) to this Next.js frontend**

---

## 1. Summary of Frontend Changes

### Design System, Theme & Navigation
- **Tokens & Styles:** `src/app/tokens.css`, `src/app/base.css`, `src/app/globals.css` (crimson `#ff0000` brand palette, Day & Dark mode CSS variables, `html:not(.dark)` logo inversion).
- **Day / Dark Mode Toggler:** `src/components/ui/animated-theme-toggler.tsx` integrated into `src/components/Header.tsx` with `localStorage.getItem('theme')` persistence in `src/app/layout.tsx`.
- **Header & Footer:** `src/components/Header.tsx` and `src/components/Footer.tsx` (with `FluidType` in `src/components/ui/fluid-type.tsx`).

### Landing Page (`src/app/page.tsx`) & Approach (`src/app/approach/page.tsx`)
- **Hero & Introduction Deck:** `SonarGrid` (`src/components/ui/sonar-grid.tsx`) + separate `.shery-deck-stat`, `.shery-deck-banner`, and `.shery-deck-media-wrap` cards (`Explore Courses` pill contrast fixed for both Day & Dark mode).
- **Crossed Infinite Ribbon:** `src/components/TrackMarquee.tsx` using `src/components/ui/infinite-ribbon.tsx` (single `#ff0000` crimson color, edge-to-edge `120vw` full-bleed wrappers, slow `78s` / `86s` scroll).
- **Comparison Section:** `src/components/ComparisonStepStack.tsx` using `src/components/ui/step-stack.tsx` (3D curling deck replacing the static comparison grid).
- **Approach Cards:** `src/components/ui/gradient-card-showcase.tsx` (`SkewCards` with `#121215` CTA text contrast fix) wired into `src/app/approach/page.tsx`.

### Courses, Player, Auth & Admin
- **Course Catalogue & Detail:** `src/components/CourseCardGrid.tsx`, `src/app/courses/page.tsx`, `src/app/courses/[slug]/page.tsx`, `src/components/CourseDetailTabs.tsx`, `src/components/EnrollButton.tsx`.
- **Course Player & Messenger:** `src/components/CoursePlayer.tsx`, `src/app/learn/[slug]/page.tsx`, `src/components/ui/CourseChatPanel.tsx`, `src/components/ui/FoldSend.tsx`, `src/components/ui/scroll-area.tsx`, `src/components/ui/avatar.tsx`, `src/lib/course-messenger.ts`.
- **Student Auth:** `src/app/login/page.tsx`, `src/components/LoginPortal.tsx`, `src/components/ui/sign-up.tsx`.
- **Admin Dashboard:** `src/app/adminswapnil/page.tsx` and `src/components/AdminDashboard.tsx` (server-verified admin session via `authApi.me()` / `authApi.login()` + course/student/messenger preview).
- **API Client:** `src/lib/api.ts` (`API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'`, `credentials: 'include'`, `cache: 'no-store'`).
- **SEO:** `src/app/sitemap.ts`, `src/app/robots.ts`, `src/lib/seo.ts`.

---

## 2. Where Cached / Hardcoded Course Data Lives (What to Remove)

Currently, the frontend has **no live CMS/WordPress connection** for course content and uses two kinds of temporary data:

### A. Static Hardcoded Course & Lesson Data
1. **`src/content/site.ts`**
   - `subjects`: Hardcoded course catalog (`ADRE Maths Course`, `slug: 'adre'`, `price: 499`, `originalPrice: 699`, `students: 84`, `views: 410`, `modules`).
   - Used by: `CourseCardGrid.tsx`, `src/app/courses/page.tsx`, `src/app/courses/[slug]/page.tsx`, `src/app/learn/[slug]/page.tsx`, `AdminDashboard.tsx`, `src/app/sitemap.ts`.
2. **`src/content/adre-lessons.ts`**
   - `adreLessons`: 52 hardcoded ADRE Basic Mathematics lessons (`id`, `number`, `title`, `duration`, `isFreePreview`).
   - Used by: `src/app/courses/[slug]/page.tsx`, `src/app/learn/[slug]/page.tsx`, `CoursePlayer.tsx`.

### B. Browser `localStorage` Cache
1. **`src/components/CoursePlayer.tsx`**
   - `localStorage.getItem(progressKey)` / `localStorage.setItem(progressKey, ...)` stores completed lesson IDs locally in the browser instead of a database.
2. **`src/lib/course-messenger.ts`**
   - Stores student–admin course messages (`getCourseMessengerStorageKey(slug)`) and a cross-tab lock key in `localStorage`.
3. **Keep `localStorage` ONLY for theme preference:**
   - `src/app/layout.tsx` and `src/components/ui/animated-theme-toggler.tsx` use `localStorage.getItem('theme')` — keep this for Day/Dark mode.

### C. Removing Next.js Build / Fetch Caching
- `src/lib/api.ts` already sets `cache: 'no-store'` on `apiFetch`.
- `src/app/courses/[slug]/page.tsx` currently uses `generateStaticParams` (SSG). When moving to live WordPress courses, switch it to dynamic rendering (`export const dynamic = 'force-dynamic';`) or on-demand ISR (`revalidate`) so price, syllabus, and new courses update immediately without a rebuild or stale cache.

---

## 3. How to Link a WordPress Backend to This Frontend

### Step 1: WordPress Setup (Headless)
On your WordPress site (e.g. `https://cms.mathswithswapnil.com`):
1. **Enable REST API / WPGraphQL** (WordPress REST API `/wp-json/` is built-in; optionally install **WPGraphQL**).
2. **LMS / Course Plugin:** Use **Tutor LMS**, **LearnDash**, or **Custom Post Types + ACF** for `courses`, `modules`, `lessons`, `notes_pdf`, and `quizzes`.
   - Expose course fields: `id`, `slug`, `title`, `priceInr`, `originalPriceInr`, `validityDays`, `image`, `modules`, `lessons` (with `videoProvider`: `'bunny' | 'youtube'`, `videoRef`, `isFreePreview`, `notesUrl`).
3. **Authentication:**
   - Install **JWT Authentication for WP-API** or configure **HttpOnly cookie auth** via a Next.js Route Handler (`/api/auth/*`) so JWT tokens are never exposed in `localStorage`.
4. **Payments (Razorpay + WooCommerce or Custom WP Endpoint):**
   - Use Razorpay for WooCommerce or a custom WordPress REST namespace (e.g. `/wp-json/mws/v1/payments/create-order` and `/wp-json/mws/v1/payments/verify`) that keeps `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` strictly on the WordPress server.

### Step 2: Update Environment Variables (`frontend/.env.local`)
Replace or point `NEXT_PUBLIC_API_URL` (and add a server-only secret if proxying through Next.js Route Handlers):
```env
NEXT_PUBLIC_API_URL=https://cms.mathswithswapnil.com
# Optional server-side proxy secret (never prefix with NEXT_PUBLIC_)
WP_API_URL=https://cms.mathswithswapnil.com
```

### Step 3: Update `src/lib/api.ts`
Map the existing typed helpers in `src/lib/api.ts` to your WordPress REST endpoints:
- `coursesApi.list()` -> `GET /wp-json/mws/v1/courses` (with `cache: 'no-store'`)
- `coursesApi.getBySlug(slug)` -> `GET /wp-json/mws/v1/courses/${slug}` (with `cache: 'no-store'`)
- `authApi.login` / `register` / `me` / `logout` -> `/wp-json/mws/v1/auth/*` (or Next.js `/api/auth/*` proxy setting an `HttpOnly` cookie)
- `paymentsApi.createOrder` / `verify` -> `/wp-json/mws/v1/payments/*`
- `subscriptionApi.status()` -> `/wp-json/mws/v1/subscription/status`
- Add `progressApi` (`GET`/`POST /wp-json/mws/v1/progress`) and `messengerApi` (`GET`/`POST`/`PATCH`/`DELETE /wp-json/mws/v1/messages`)

### Step 4: Replace Hardcoded & Cached Course Data in Components
1. **`src/app/courses/page.tsx` & `src/components/CourseCardGrid.tsx`:**
   - Fetch `courses` from `coursesApi.list()` instead of importing `subjects` from `src/content/site.ts`.
2. **`src/app/courses/[slug]/page.tsx`:**
   - Add `export const dynamic = 'force-dynamic';` (remove `generateStaticParams` or disable static course caching).
   - Fetch course details and syllabus from `coursesApi.getBySlug(slug)` instead of `subjects` + `adreLessons`.
3. **`src/app/learn/[slug]/page.tsx` & `src/components/CoursePlayer.tsx`:**
   - Verify enrollment via `subscriptionApi.status()` on load; redirect to `/courses/[slug]` if not enrolled.
   - Fetch lessons, video embed URLs (signed Bunny Stream tokens for paid lessons, YouTube for `isFreePreview`), and signed PDF URLs from WordPress instead of `src/content/adre-lessons.ts`.
   - Replace `localStorage` completion tracking (`progressKey`) with `progressApi`.
4. **`src/lib/course-messenger.ts` & `src/components/AdminDashboard.tsx`:**
   - Replace `localStorage` reads/writes in `course-messenger.ts` with `messengerApi` calls to WordPress.
   - Protect `/adminswapnil` (`src/components/AdminDashboard.tsx`) with real WordPress `admin` role checks (`authApi.me()`) instead of any temporary client-side password gate (rotate any previously used temporary passcode outside documentation).
5. **Clean up unused static files once migrated:**
   - Remove `subjects` from `src/content/site.ts` (keep `site`, `navigation`, `faqs`, and marketing copy if needed, or move those to WordPress too) and delete `src/content/adre-lessons.ts`.
   - Delete any `localStorage` keys for `mws_progress_*` and `mws_messenger_*` on login/logout so no stale course cache remains in the user's browser.
