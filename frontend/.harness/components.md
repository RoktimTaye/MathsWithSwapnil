# Component Plan (Motion Budget: High — Sheryians Parity)

| # | Component | Section | Purpose | API / Fallback |
|---|---|---|---|---|
| 1 | `Header` + `ScrollProgress` | Top sticky bar | Floating centered pill nav + Contact pill + Start Learning + scroll progress | React state + GSAP scrub (`scaleX: 0` fallback) |
| 2 | `HeroBentoDeck` | Above the fold | Centered `[Exams]` bounding-box hero + 3-tile bento deck | GSAP staggered entrance + clip-path (`prefers-reduced-motion` instant) |
| 3 | `DualMarquee` | Mid-page | Opposing dual-row infinite marquee of verified features & tracks | CSS keyframe loops paused on hover (static wrapped grid in reduced motion) |
| 4 | `YouTubeShowcase` + `BrightBentoCollage` | Center contrast | Sheryians 3-card YouTube rail + bright white/rose bento mosaic | GSAP `ScrollTrigger` stagger (`immediateRender: false`) |
| 5 | `ClosingParallax` | Pre-footer | Centered `[Swapnil]` closing CTA over floating tilted course thumbnails | GSAP `ScrollTrigger` parallax scrub (static subtle cards in reduced motion) |
