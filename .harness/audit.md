# Slop Audit v4 — Full Orchestra (Real People Photos + Uploaded Logo + Instrument Serif + Self-Contained Routes)

- **Logo:** Replaced with user-uploaded white transparent mark, cropped cleanly from `1080×1350` to `782×311` (`public/images/mws-logo.png`).
- **Real Photography (NanoBanana 3):** 4 photorealistic 16:9 editorial photos of real Indian students (`course-adre-real.jpg`, `course-quant-real.jpg`, `course-aptitude-real.jpg`, `course-assam-real.jpg`).
- **Typography:** Added **`Instrument Serif` (`italic`)** accent font alongside **`Bricolage Grotesque`** + **`Manrope`** via `next/font/google`.
- **Self-Contained Routing:** Removed **every** external link to `mathswithswapnil.com`; added `/login` Student Portal (Sign In / Create Account + interactive dashboard preview) and `/courses/[slug]` static dynamic course pages for all 4 tracks.
- **Extra GSAP Animations:** Sticky scroll progress bar, staggered hero + `Instrument Serif` bounding-box pop + pulsing corner handles, clip-path bento deck reveal, dual opposing infinite marquees, desktop 3D perspective card tilt (`gsap.quickTo`), floating closing photo parallax scrub, and magnetic primary CTA buttons (`prefers-reduced-motion` safe).
