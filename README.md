# Maths With Swapnil — Frontend (Temporary UI Setup)

Frontend UI/UX for **Maths With Swapnil** (Guwahati, Assam), built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **GSAP**, and **Framer Motion**.

> **Status:** This repository currently contains **only the frontend UI** with temporary client-side/static data. There is **no backend, database, authentication, payment gateway, or server API** connected yet. Once the backend is added, the temporary `localStorage` and static data modules listed below can be swapped for real API/database calls without changing the UI.

---

## Features

- **Day / Dark Mode:** Light (white & `#FF0000` crimson red) and dark (obsidian & `#FF0000` crimson red) themes with circular view-transition animation via `AnimatedThemeToggler` (persisted in `localStorage` under `theme`).
- **Interactive Motion:**
  - Interactive **`SonarGrid`** canvas background in the hero (ambient pings + tap/click ripples).
  - **GSAP + ScrollTrigger** choreography (scroll progress bar, staggered hero reveal, 3D course card tilt, magnetic CTAs, parallax closing cards, dual opposing feature marquees).
  - WebGL2 **`FluidType`** liquid-glass watermark in the footer.
  - Typewriter animation on FAQ answers with `prefers-reduced-motion` support.
- **Public Course Catalogue (No Login Required):** Active course **ADRE Maths Course** (`₹499` / `₹699`, `84` enrolled, `410` views) with sorting (`Newest`, `Oldest`, `Price high`, `Price low`, `Most Viewed`) and dedicated syllabus page.
- **Course Learning Workspace (`/learn/adre`):** 52-lesson syllabus list, progress tracking, Notes PDF tab, Practice Quiz tab, and a per-course **Course Messenger** (Student ↔ Admin doubt/help chat).
- **Admin Dashboard Preview (`/admin`):** Overview metrics, course list, student list, and **Messages** tab to view and reply to per-course student messages.
- **Typography:** `Bricolage Grotesque` (display), `Manrope` (body/UI), and `Instrument Serif` (italic accent) loaded via `next/font/google`.

---

## Routes

| Route | Description | Current Data Source |
| --- | --- | --- |
| `/` | Homepage (hero with `SonarGrid`, track marquee, course grid, feature marquees, YouTube showcase, community collage, comparison, typing FAQ, closing CTA) | Static (`src/content/site.ts`) |
| `/courses` | Public course catalogue with sorting and pricing | Static (`src/content/site.ts`) |
| `/courses/[slug]` | Course detail & curriculum page (`/courses/adre`) | Static (`src/content/site.ts`, `src/content/adre-lessons.ts`) |
| `/learn/[slug]` | Student course player, Notes PDF, Quiz, and per-course **Course Messenger** (`/learn/adre`) | `localStorage` + static (`src/lib/course-messenger.ts`, `src/content/adre-lessons.ts`) |
| `/admin` | Admin dashboard preview (Overview, Courses, per-course Messages, Students) | `localStorage` + mock metrics (`src/components/AdminDashboard.tsx`) |
| `/login` | Student sign-in / sign-up UI preview | Local React state (`src/components/LoginPortal.tsx`) |
| `/approach` | Teaching approach and learning sequence | Static (`src/content/site.ts`) |
| `/about` | About Swapnil Boruah | Static (`src/content/site.ts`) |
| `/faq` | Frequently asked questions with typing answer animation | Static (`src/content/site.ts`) |
| `/contact` | Email, phone, and Guwahati location details | Static (`src/content/site.ts`) |

---

## Temporary UI Setup → Backend Handoff Map

When integrating the backend, replace the temporary client/static sources in these files:

| Area | Temporary Frontend File | What It Currently Does | Backend Replacement Needed |
| --- | --- | --- | --- |
| **Course Catalog & Site Copy** | `src/content/site.ts` | Hardcodes `subjects` (currently `ADRE Maths Course`), FAQs, and testimonials | Fetch published courses, enrollment counts, and view counts from database |
| **Lessons, Syllabus & Quiz** | `src/content/adre-lessons.ts` | Hardcodes 52 ADRE lessons, includes/benefits, and `sampleQuizQuestions` | Load modules/lessons from DB; serve Bunny Stream embed tokens (paid) or YouTube IDs (`isFreePreview` only); grade quizzes server-side |
| **Course Player & Progress** | `src/components/CoursePlayer.tsx` | Stores completed lesson IDs in `localStorage` (`mws-progress-<slug>`); renders placeholder video & sample PDF/quiz | Gate behind enrollment check; persist `progress` to DB; fetch signed PDF URLs from storage |
| **Course Messenger (Student ↔ Admin)** | `src/lib/course-messenger.ts` | Stores per-course chat messages in `localStorage` (`mws-course-messenger-<slug>`) so students and `/admin` share threads locally | Persist messages per `(course_id, student_id)` in DB with real-time updates (e.g., Supabase Realtime / WebSockets) and auth checks |
| **Authentication** | `src/components/LoginPortal.tsx` | Validates email/password length locally and shows a workspace preview | Wire to real auth (Email/Password + Google OAuth + session cookies / JWT + role check for `/admin`) |
| **Payments / Enrollment** | `src/app/courses/[slug]/page.tsx` | Links directly to `/learn/adre` or `/login` without checkout | Create order server-side, open payment checkout (e.g., Razorpay), verify signature & webhook before granting enrollment |
| **Admin Dashboard** | `src/components/AdminDashboard.tsx` | Displays static placeholder analytics (`barData`, stats) and local messenger threads | Protect `/admin` by `admin` role; query real revenue, enrollments, students, and course CRUD |

For the full proposed database schema, Row Level Security (RLS) rules, API route contracts, and environment variables, see [`BACKEND_GUIDE.md`](./BACKEND_GUIDE.md).

---

## SEO, Open Graph & Security (Frontend)

- **Metadata & Canonicals (`src/lib/seo.ts`, `src/app/layout.tsx`):** Every public route sets self-referencing canonicals, Open Graph (`en_IN`, `1200×630`), and Twitter `summary_large_image` cards. Uses `NEXT_PUBLIC_SITE_URL` (defaults to `https://mathswithswapnil.com`).
- **Structured Data (JSON-LD):** `EducationalOrganization` on `/` (`src/app/page.tsx`) and `Course` on `/courses/[slug]` (`src/app/courses/[slug]/page.tsx`).
- **Sitemap & Robots:** Dynamic `src/app/sitemap.ts` (`/sitemap.xml`) and `src/app/robots.ts` (`/robots.txt`). Private routes (`/login`, `/admin`, `/learn/[slug]`) are marked `noindex, nofollow` and disallowed in `robots.txt`.
- **Security Headers & Legacy Redirects (`next.config.ts`):** `trailingSlash: false`, `poweredByHeader: false`, `308` permanent redirects from legacy WordPress paths (`/hello-world`, `/all-courses`, `/courses/adre-maths-course/:id`, etc.), and `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` headers.

---

## Tech Stack

- **Framework:** Next.js `16.4.5` (App Router, Turbopack), React `19.1`, TypeScript `5.9`
- **Styling:** Tailwind CSS `4.1` + CSS custom properties (`src/app/tokens.css`, `src/app/base.css`, `src/app/globals.css`)
- **Animation & UI:** `gsap`, `@gsap/react`, `framer-motion`, `motion`, `lucide-react`

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev        # Start development server
npm run build      # Create production build
npm run start      # Start production server
npm run lint       # Run ESLint
npm run typecheck  # Run TypeScript check
```
