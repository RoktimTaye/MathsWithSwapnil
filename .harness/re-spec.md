# Reverse-Engineered Spec: sheryians.com → mathswithswapnil.com (Live Recon v2)

## Measured Live Reference: `sheryians.com`
- **Loaded Fonts:** `Neue Machina` (display, `57.5px`, `-0.025em` tracking, tight line-height `1.06`) + `Manrope` (UI/body, medium 500)
- **Hero Pattern:** Bold oversized editorial statement, high-contrast action pair, strong visual focal frame
- **Section Cadence:** Hero → Kinetic Ticker → Course Cards (visual thumbnails + badges + action bar) → YouTube / Free Learning Band → Why Choose (6-item modular bento/grid) → Comparison Split → FAQs → About Educator → Closing CTA → Multi-column Footer

## Adaptation Rules (Maths With Swapnil Brand)
- **Color Palette:** Preserves 100% Maths With Swapnil **White (`#fffcfc`) & Signature Crimson Red (`#c8102e`)** + Charcoal (`#141416`) footer/contrast — never dark neon green.
- **Typography:** `Bricolage Grotesque` (expressive geometric display echoing `Neue Machina`) + **`Manrope`** (exact Sheryians body font via `next/font/google`).
- **Live Content Extracted from `mathswithswapnil.com`:**
  - Headline: *"Learn Smart. Score Higher."*
  - Subhead: *"Master mathematics. Crack competitive exams with confidence."*
  - 6 verified features: Concept-Based Teaching, Exam-Oriented Preparation, Live Interactive Classes, Recorded Lectures, Practice Sets & Mock Tests, Doubt Clearing Support.
  - 4 popular tracks: ADRE, Quantitative Mathematics, Aptitude, Assam Government Exams.
  - Official YouTube channel, Instagram, Facebook, Kharguli Guwahati, `+91 8334873986`, `boruahswapnil96@gmail.com`.
- **Media:** 4 bespoke **NanoBanana 3** (`image-generator`) 16:9 editorial thumbnails in `public/images/course-*.png` matching white/red/charcoal palette (zero text baked in images).

## GSAP Motion System (Enhanced)
1. **Top Scroll Progress Bar** (`gsap.to(..., { scaleX: 1, scrollTrigger: { scrub: 0.15 } })`)
2. **Hero Staggered Reveal + Clip-Path Portrait Entrance** + subtle floating drift on hero badge
3. **Magnetic Primary CTA Micro-Interaction** (desktop pointermove spring via `gsap.quickTo`)
4. **Kinetic Horizontal Marquee** (paused on hover, static wrapped row for reduced motion)
5. **ScrollTrigger Staggered Reveals** (`immediateRender: false` so every section stays visible by default)
6. **Desktop ScrollTrigger Parallax Scrub** on educator portrait frame
