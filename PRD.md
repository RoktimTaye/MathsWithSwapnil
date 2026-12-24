# Maths With Swapnil — Website Revamp PRD

**Status:** Implemented in the local workspace; ready for owner review  
**Product:** Public marketing and course-discovery website  
**Primary release:** Multi-page public marketing site, with outbound paths to the existing course/dashboard experience  
**Visual direction:** Bold editorial education, red and white first

## 1. Product summary

Redesign Maths With Swapnil into a fast, credible, mobile-first learning website for students preparing for ADRE, Assam government exams, aptitude tests, and quantitative mathematics assessments.

The release combines a long-form homepage with focused Courses, Our approach, About Swapnil, FAQ, and Contact pages. It should make students understand the offer quickly, see which course is right for them, and move confidently to enrolment or the existing learning dashboard. It must feel distinctly like an Assamese competitive-exam education brand: focused, human, rigorous, and energetic—not like a generic coaching-centre template.

The design may take high-level inspiration from the supplied references' oversized type, cinematic image/video framing, strong editorial pacing, and project-style visual modules. It must **not** copy their layout, wording, logos, imagery, video, source code, or distinctive visual assets. All final copy, media, and compositions must be original to Maths With Swapnil.

## 2. Goals and success measures

### Primary goals

1. Make the value proposition and primary action understandable within the first viewport.
2. Increase qualified clicks to **Explore courses** and **Start learning**.
3. Improve confidence through transparent course information, instructor presence, and real proof.
4. Deliver an excellent experience from 320 px mobile screens through large desktop displays.

### Success metrics

Establish a pre-launch baseline, then measure 30/60/90-day change for:

- Homepage-to-course-catalogue click-through rate.
- Homepage-to-dashboard/enrolment click-through rate.
- CTA click rate by placement and device.
- Course-card engagement and FAQ completion rate.
- Core Web Vitals, especially LCP and CLS.
- Mobile bounce rate and session depth.

Do not publish invented student counts, pass rates, ranks, testimonials, partners, or review scores. Show these only after the owner supplies verifiable, approved source material.

### Non-goals for this release

- Rebuilding authentication, payments, the learner dashboard, or the video-class platform.
- Publishing course prices, schedules, outcomes, or testimonials that have not been approved.
- Building a multi-page blog or a student community product.

## 3. Users and jobs to be done

| Audience | Need | Site response |
| --- | --- | --- |
| First-time exam aspirant | “Can this help me prepare, and where do I begin?” | Clear positioning, course routes, teaching approach, simple CTA. |
| Returning learner | “I already enrolled; take me to class.” | Persistent **Student login / dashboard** action. |
| Parent or guardian | “Is this credible and appropriate?” | Instructor story, transparent course details, contact route, real proof. |
| Exam-focused student with limited time | “Can I learn around my schedule?” | Recorded-lesson and revision information, only where true. |

## 4. Brand and visual system

### Brand principles

- **Clear over clever:** Maths should feel understandable, never intimidating.
- **A teacher, not a faceless platform:** Swapnil's presence is central and authentic.
- **Exam-aware, not fear-driven:** Use focused, practical language.
- **Bold but disciplined:** High visual contrast, generous space, minimal decorative clutter.

### Colour tokens

Red and white are the primary system. Black/charcoal is permitted for body text and accessibility; pale rose is a supporting surface, not a third brand colour.

```css
:root {
  --mws-red: #C8102E;
  --mws-red-deep: #9F0B23;
  --mws-red-soft: #FDEBED;
  --mws-white: #FFFFFF;
  --mws-ink: #161616;
  --mws-muted: #656565;
  --mws-line: #E7E1E1;
  --mws-focus: #161616;
}
```

- Primary surfaces: white and `--mws-red`.
- Primary CTA: red on white; inverse white on red when placed on a red surface.
- Text: ink on white; white on red. Maintain WCAG AA contrast at minimum.
- Do not use a rainbow palette, a purple/blue gradient, or gradients as a substitute for imagery.

### Typography

Use one robust sans-serif family with an optional restrained serif accent only if licensing is confirmed. Suggested public fallback: **Inter** for UI/body and **Manrope** or **DM Sans** for display, pending brand approval.

| Role | Desktop | Mobile | Treatment |
| --- | ---: | ---: | --- |
| Display / hero | clamp(56px, 9vw, 148px) | 52–68px | Heavy or bold, tight line-height (0.88–0.98) |
| Section heading | clamp(40px, 6vw, 88px) | 36–48px | Bold, compact measure |
| Card heading | 24–32px | 22–28px | Semibold/bold |
| Body | 16–18px | 16px | 1.45–1.6 line-height |
| Navigation / label | 14–16px | 14–16px | Normal tracking; sentence case |

Do not use all-caps as the default body or navigation style. Large type should carry the page's energy; readable body copy should carry the detail.

### Layout and visual language

- Maximum content width: 1440 px; horizontal padding: 24 px mobile, 40 px tablet, 56 px desktop.
- Use a 12-column desktop grid and a 4-column mobile grid.
- Prefer flat colour fields, editorial cropping, large type, ruled dividers, and one meaningful image/video moment per section.
- Use an asymmetric, editorial composition—without reproducing either supplied reference's structure.
- Corners: use a restrained 16–28 px radius for media/cards. Reserve fully rounded shapes for avatars or small controls only.
- Avoid nested cards, fake browser windows, generic icon grids, decorative dots, and visual noise.

## 5. Information architecture

### Primary navigation

- Logo: Maths With Swapnil (links to the homepage)
- Courses (`/courses`)
- Our approach (`/approach`)
- About Swapnil (`/about`)
- FAQ (`/faq`)
- Contact (`/contact`)
- Primary action: **Start learning** → approved enrolment/dashboard URL

On mobile, open this navigation from an accessible menu button. The menu must trap focus while open, close with Escape, and include the primary action.

### External destinations

- **Explore courses** → `/all-courses/` or the confirmed catalogue route.
- **Start learning** / **Student login** → `/dashboard/` or the confirmed dashboard/login route.
- Social links → official Instagram, YouTube, and Facebook URLs supplied by the owner.

All destination URLs must be configurable rather than hard-coded across multiple components.

### Public routes

- `/` — Homepage, positioning, subject finder, approach overview, instructor introduction, FAQs, and course/dashboard actions.
- `/courses` — Subject overview that hands off to the existing course catalogue for current course data.
- `/approach` — Concept, practice, and revision story.
- `/about` — Instructor introduction using approved biography and imagery.
- `/faq` — Shared, accessible FAQ content.
- `/contact` — Approved email, telephone, location, and social routes.

The marketing site must not duplicate course checkout, learner authentication, or dashboard content.

## 6. Homepage requirements

The homepage contains nine content blocks, in this order. Anchors may scroll smoothly only when reduced motion is not requested.

### 6.1 Sticky header

**Purpose:** orientation and immediate conversion path.

- White header on light sections; invert to red/white only when a documented design state requires it.
- Logo left, desktop nav centre/right, primary CTA right.
- On scroll, header may gain a thin border and compact vertical padding; it must not obscure content.
- No more than one prominent header CTA.

### 6.2 Hero — “Maths made clear. Scores made possible.”

**Purpose:** explain the promise and drive the first course action.

- Oversized two-to-three-line headline, maximum 60 characters.
- Supporting sentence, maximum 22 words, naming the relevant exams only when accurate.
- Actions: **Explore courses** (primary) and **Student login** (secondary).
- Hero visual: a high-quality original portrait or short muted video of Swapnil teaching/interacting with maths material. Use the owner’s approved media only.
- On desktop, compose text and visual as an editorial split; on mobile, retain a clear first-screen CTA without the image obscuring text.
- Add an optional small factual line such as “For ADRE, Assam government exams and aptitude”—not an unverified claim.

### 6.3 Course finder / course strip

**Purpose:** get a student to the appropriate learning path quickly.

- Heading: “Find your starting point.”
- Display 3–4 real course categories/cards: for example ADRE, Quantitative Mathematics, Aptitude, Assam Government Exams. Names must be confirmed before build.
- Each card contains: course name, one-line outcome, study format/schedule only when supplied, and **View course**.
- Include an **All courses** CTA.
- Cards use visual hierarchy and image/number/subject treatment; they must not simply repeat the feature grid from the old site.

### 6.4 Teaching approach — “Understand the why.”

**Purpose:** differentiate the pedagogy.

- A red editorial section with a large statement and one original teaching visual.
- Present up to three concise principles: concept clarity, exam-aware practice, consistent revision.
- Do not claim live classes, recordings, mock tests, or doubt support unless each is currently available for the applicable course.

### 6.5 How learning works

**Purpose:** reduce uncertainty before enrolment.

- A simple three-step sequence: choose a course → learn the concepts → practise and revise.
- Each step gets one sentence, not a dense paragraph.
- Use real screenshots of the learning dashboard/video experience if permission and assets are supplied. If not, use an elegant red/white illustrative layout with clearly labelled placeholders—not fabricated product UI.

### 6.6 About Swapnil

**Purpose:** establish personal credibility.

- Original portrait plus a concise first-person or third-person introduction.
- Include background/credentials only as supplied and approved by Swapnil.
- Optional CTA: **Meet your educator** linking to an eventual about page or opening a short expanded bio.

### 6.7 Learner proof (conditional)

**Purpose:** provide evidence.

- Render this section only when the client provides approved testimonials, student work, results, press mentions, or review data.
- Every testimonial needs student name/initial policy, course, permission confirmation, and exact quote.
- If evidence is not ready, omit the section. Do not replace it with invented numbers or generic quote cards.

### 6.8 FAQ

**Purpose:** resolve common enrolment questions near conversion.

- Accessible accordion, with one item expanded at a time by default.
- Initial questions: who each course is for; access duration; live vs recorded availability; language; payment/enrolment; technical support; how to contact support.
- Answers must be confirmed by the course operator before publishing.

### 6.9 Final CTA and footer

**Purpose:** give a decisive final action and provide support routes.

- High-contrast red close: “Ready to make maths your strength?”
- Actions: **Explore courses** and **Contact us**.
- Footer contains logo, concise mission, navigation, official social links, contact email/phone/address only when approved, privacy/terms links, and current copyright year.
- Do not include a “Powered by” label unless contractually necessary.

## 7. Functional requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| FR-01 | Anchor navigation | Each header/footer anchor lands at the correct visible section without hiding its heading behind the sticky header. |
| FR-02 | CTA configuration | Every CTA destination can be changed from one configuration/content source. |
| FR-03 | Course cards | Each real card has name, summary, destination, and accessible interactive state. |
| FR-04 | Mobile menu | Keyboard-operable; closes on Escape and link selection; returns focus to menu trigger. |
| FR-05 | FAQ | Buttons expose expanded/collapsed state with `aria-expanded`; content is keyboard-operable. |
| FR-06 | Media | Video is muted, looped, `playsinline`, has a poster image, and never blocks first-content render. |
| FR-07 | Forms | If a contact form is introduced, show validation, privacy text, success/error state, and a configured endpoint. It is out of scope until the destination is approved. |
| FR-08 | Analytics | Track CTA clicks, course-card clicks, FAQ opens, nav-menu use, and outbound dashboard/catalogue clicks without recording sensitive learner information. |

## 8. Content and asset checklist

The site cannot be finalised with generic placeholders. Before production launch, provide:

- SVG/transparent logo, brand name spelling, and any existing brand guidelines.
- 3–6 high-resolution original photos of Swapnil (portrait, teaching, classroom/whiteboard) and release/usage confirmation.
- Optional 8–15 second landscape/vertical teaching video; no external third-party video links from the reference prompts.
- Approved course names, short descriptions, course links, formats, access duration, schedules, language, and prices if they will be public.
- Verified instructor bio/credentials.
- Approved contact details, legal pages, and official social URLs.
- Approved testimonials/results with consent, if this section is desired.
- Exact dashboard/login and course catalogue routes.

## 9. Technical stack and implementation

Build the public site with **Next.js + React + TypeScript**. Use the Next.js App Router for page composition, server rendering, metadata, image optimisation, and performant delivery. Keep a small, typed content/configuration layer so the owner can update course links and approved content without hunting through page markup.

### Required stack

| Area | Technology | Use in this project |
| --- | --- | --- |
| Application framework | Next.js (App Router) + React + TypeScript | Public homepage, SEO, server rendering, route handoffs, reusable components. |
| Styling | Tailwind CSS + CSS custom properties | Red/white design tokens, responsive layouts, component states, and consistent spacing. |
| Animation | GSAP + ScrollTrigger + `@gsap/react` | Editorial hero reveal, controlled scroll entrances, text/media choreography, and cleanup-safe React animation contexts. |
| Smooth scroll | Lenis, integrated carefully with GSAP ScrollTrigger | Optional premium scrolling feel on capable devices; must be disabled for reduced motion and never interfere with native navigation. |
| UI primitives | Radix UI or shadcn/ui primitives | Accessible mobile menu, accordion/FAQ, dialogs, and focus management. Restyle all primitives to the brand system. |
| Forms and validation | React Hook Form + Zod | Contact/enquiry form validation and typed data handling, if a form is approved. |
| Content | Sanity CMS or a typed local MDX/JSON content layer for V1 | Editable courses, FAQ, instructor content, CTA routes, approved proof, and SEO text. Choose Sanity when non-technical editing is required. |
| Media | Next/Image + a managed image CDN (Cloudinary or Sanity Image CDN) | Responsive, cropped, optimised instructor/course imagery. |
| Analytics | GA4 or Plausible, plus Vercel Analytics/Speed Insights | CTA, course-card, FAQ, and outbound-link events; Core Web Vitals. |
| Testing | Playwright + Vitest + axe-core | Cross-browser flow tests, component tests, and automated accessibility checks. |
| Deployment | Vercel | Preview deployments, production hosting, caching, and rollback support. |

### Architecture rules

- Prefer React Server Components by default. Use Client Components only where interactivity requires them (GSAP sections, mobile menu, FAQ, form controls).
- Isolate animation code in client components and use `useGSAP()` / `gsap.context()` so timelines are correctly reverted on route changes and React re-renders.
- Use `next/font` for self-hosted or Google font delivery; do not depend on unlicensed reference-site fonts.
- Use `next/image` with defined aspect ratios and responsive `sizes`; optimise all owner-supplied media before launch.
- Keep the existing dashboard and catalogue as external handoff URLs until they are explicitly migrated. Never bundle or duplicate their authentication/payment logic in this marketing release.
- Store URLs, course information, approved claims, and social/contact data in one typed content source.

### GSAP motion specification

- GSAP is used for page-hero entrances, sequenced section reveals, and media masking/cropping effects that support the learning narrative.
- Use `gsap.matchMedia()` with ScrollTrigger to create breakpoint-specific motion and avoid desktop timelines on mobile.
- Respect `prefers-reduced-motion`: do not initialise scroll-driven animations or Lenis; render final content states immediately.
- Animate only `transform`, `opacity`, and clip/mask properties that remain performant. Do not animate layout properties (`width`, `height`, `top`, `left`) or run continuous decorative loops.
- Scroll-triggered content must remain visible and usable if JavaScript fails or GSAP is not loaded.
- Lazy-load GSAP-heavy below-the-fold sections where this improves initial load without causing content shifts.

Suggested component outline:

```text
src/
  components/
    Header, Hero, CourseGrid, Approach, LearningSteps,
    EducatorStory, Proof, FAQ, FinalCTA, Footer
  content/
    site.ts, courses.ts, faq.ts
  assets/
  pages/ or app/
    Home
```

If the current WordPress installation must remain the CMS, use it as a headless content source for Next.js only after confirming hosting, authoring workflow, webhooks, and the current dashboard integration. Alternatively, retain WordPress for the existing learning/dashboard flows while the Next.js site owns the public marketing experience. Do not disrupt `/dashboard/` or existing payment/authentication paths during the visual refresh.

### Performance requirements

- Target LCP ≤ 2.5 seconds on a representative mid-tier mobile connection.
- Reserve dimensions for all images/media to prevent layout shifts.
- Serve responsive AVIF/WebP images; lazy-load media below the fold.
- Prefer CSS/transforms for motion; do not animate layout properties (`width`, `height`, `top`, `left`).
- Defer nonessential scripts and third-party embeds.

### Accessibility requirements

- Meet WCAG 2.2 AA for contrast, keyboard navigation, focus visibility, semantics, and forms.
- Use one `h1`, ordered headings, descriptive links, and meaningful image alt text.
- All controls require visible `:focus-visible` styles.
- Honour `prefers-reduced-motion`; animations become instant/minimal and autoplay video can be paused/avoided where appropriate.
- Do not convey essential meaning by colour alone.

### Browser and responsive support

- Test at 320, 375, 768, 1024, 1280, and 1440+ px widths.
- Support the latest two versions of Chrome, Edge, Firefox, and Safari; test iOS Safari and Android Chrome.
- No horizontal scrolling at any supported viewport.

## 10. Motion and interaction

Motion should guide attention, not imitate an agency-showreel site.

- Use 150–250 ms opacity/transform transitions for controls and card states.
- One optional hero reveal and subtle section entrances are sufficient.
- Course cards may elevate or change border/background on hover; mobile receives an active/pressed state.
- Never use `transition: all`, parallax that affects readability, distracting cursor effects, or auto-playing audio.

## 11. Delivery phases

### Phase 1 — Discovery and content lock

Confirm brand assets, course facts, destination URLs, legal/contact information, real proof, and the current platform's integration constraints.

### Phase 2 — UX and visual design

Produce desktop and mobile designs for all nine homepage blocks, including navigation states, CTA states, FAQ states, and a content/asset map. Obtain approval before implementation.

### Phase 3 — Build

Implement responsive components, configurable content, media optimisation, routing/outbound links, analytics events, and accessibility behaviour.

### Phase 4 — QA and launch

Validate links, dashboard handoff, visual rendering, mobile menus, keyboard flow, contrast, reduced motion, performance, SEO metadata, analytics, and production deployment/rollback plan.

## 12. Definition of done

The revamp is ready to launch when:

1. All six public routes share the approved red-and-white design system and original Maths With Swapnil content and assets.
2. Every navigation item, CTA, course card, social link, and legal link has a tested destination.
3. No unverified educational claims, testimonials, statistics, logos, or reference-site assets remain.
4. All required breakpoint, accessibility, and performance checks pass.
5. The owner has approved content, media, course data, and final production URLs.
6. The existing dashboard/course flow still works without regression.

## 13. Decisions to confirm before launch

1. Confirm the current course catalogue and dashboard URLs remain the approved production handoffs.
2. Supply/approve the course data and which learning features are genuinely available per course.
3. Choose the approved portrait/video asset set for Swapnil.
4. Decide whether testimonials/results will be available for launch.
5. Confirm the long-term workflow for editing course details and approved copy.
