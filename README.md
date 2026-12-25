# Maths With Swapnil — Frontend

Public marketing and course-discovery website for **Maths With Swapnil** (Guwahati, Assam), built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **GSAP**, and **Framer Motion**.

## Features

- **Day / Dark Mode:** Full light (white & crimson red) and dark (obsidian & crimson red) themes with circular view-transition animation via `AnimatedThemeToggler` (persisted in `localStorage`).
- **Interactive Motion:**
  - Interactive crimson **`SonarGrid`** canvas background in the hero (ambient pings + tap/click ripples).
  - **GSAP + ScrollTrigger** choreography (scroll progress bar, staggered hero reveal, 3D course card tilt, magnetic CTAs, parallax closing cards, dual opposing feature marquees).
  - WebGL2 **`FluidType`** liquid-glass watermark in the footer.
  - Typewriter animation on FAQ answers with `prefers-reduced-motion` support.
- **Public Course Catalogue (No Login Required):** Interactive sorting (`Newest`, `Oldest`, `Price high`, `Price low`, `Most Viewed`), live badges, pricing/discounts, and dedicated syllabus pages for each course.
- **Self-Contained Routing:** Internal routes for courses and a client-side student login portal preview (`/login`).
- **Typography:** `Bricolage Grotesque` (display), `Manrope` (body/UI), and `Instrument Serif` (italic accent) loaded via `next/font/google`.

## Routes

| Route | Description |
| --- | --- |
| `/` | Homepage (hero with `SonarGrid`, track marquee, 4-column course grid, dual feature marquee, YouTube showcase, community bento collage, comparison cards, typing FAQ, closing CTA) |
| `/courses` | Full course catalogue with sorting and public pricing |
| `/courses/[slug]` | Course detail pages (`adre`, `quantitative-mathematics`, `aptitude`, `assam-government-exams`) |
| `/approach` | Concept-first teaching approach and learning sequence |
| `/about` | About Swapnil |
| `/faq` | Frequently asked questions with typing answer animation |
| `/contact` | Email, phone, and Guwahati location details |
| `/login` | Student portal UI preview (frontend only; no backend auth yet) |

## Tech Stack

- **Framework:** Next.js `16.4.5` (App Router, Turbopack), React `19.1`, TypeScript `5.9`
- **Styling:** Tailwind CSS `4.1` + CSS custom properties (`src/app/tokens.css`, `src/app/base.css`, `src/app/globals.css`)
- **Animation & UI:** `gsap`, `@gsap/react`, `framer-motion`, `motion`, `lucide-react`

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

## Notes

- **Frontend only:** All data lives in `src/content/site.ts`. There is no backend database, API, or payment integration yet.
- **Adding a backend:** See [`BACKEND_GUIDE.md`](./BACKEND_GUIDE.md) for the complete database schema, RLS rules, API route contracts, Razorpay/Bunny/Qwen integration plan, and `.env` setup.
- **Pricing:** `ADRE Maths Course` (`₹499` / `₹699`, `83` enrolled, `410` views) reflects the live screenshot provided; the other three course prices are placeholders editable in `src/content/site.ts`.
- **Photos:** Course and classroom photography sourced via Unsplash.
