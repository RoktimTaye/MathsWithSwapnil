import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ComparisonStepStack } from '@/components/ComparisonStepStack';
import { CourseCardGrid } from '@/components/CourseCardGrid';
import { Faq } from '@/components/Faq';
import { Motion } from '@/components/Motion';
import { TrackMarquee } from '@/components/TrackMarquee';
import { CardSpotlight } from '@/components/ui/card-spotlight';
import CaseStackScroll from '@/components/ui/case-stack-scroll';
import { SonarGrid } from '@/components/ui/sonar-grid';
import { site, whyChooseItems } from '@/content/site';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/seo';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Maths With Swapnil | ADRE & Competitive Maths',
    description:
      'Concept-led mathematics preparation for ADRE 3.0, Assam Police SI, and competitive exams with Swapnil Boruah.',
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_IN',
    type: 'website',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'Maths With Swapnil — ADRE Maths Course' }]
  }
};

function ArrowRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowUpRight() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.8-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}

export default function Home() {
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: SITE_NAME,
    url: SITE_URL,
    email: site.email,
    telephone: site.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.location,
      addressLocality: 'Guwahati',
      addressRegion: 'Assam',
      addressCountry: 'IN'
    },
    sameAs: [site.social.instagram, site.social.youtube, site.social.facebook]
  };

  return (
    <Motion>
      <main id="main">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        {/* 1. Sheryians Monumental Centered Hero + Interactive SonarGrid + Bento Deck */}
        <section className="shery-hero" id="top" data-story-hero aria-labelledby="hero-title">
          <SonarGrid
            color="#ff0000"
            spacing={28}
            dotRadius={1.35}
            baseOpacity={0.22}
            pingEvery={2.6}
            speed={240}
            ringWidth={95}
            amplitude={2.1}
            seedPing
            className="shery-sonar-bg"
          >
            <div className="shery-hero-bg" aria-hidden="true" />
            <div className="container shery-hero-inner">
            <p className="shery-hero-kicker" data-hero-reveal>
              LEARN. PRACTISE. SCORE HIGHER.
            </p>
            <h1 id="hero-title" data-hero-reveal>
              Master The Maths That{' '}
              <span className="shery-select-box italic-accent">
                <span className="corner tl" aria-hidden="true" />
                <span className="corner tr" aria-hidden="true" />
                <span className="corner bl" aria-hidden="true" />
                <span className="corner br" aria-hidden="true" />
                Exams
              </span>{' '}
              Actually Test!
            </h1>
            <p className="shery-hero-lead" data-hero-reveal>
              Concept-first preparation for ADRE, Assam government exams, aptitude and quantitative mathematics.
            </p>
            <div className="shery-hero-actions" data-hero-reveal>
              <Link className="button button-red" href={site.catalogue} data-magnetic>
                <span>Start Journey</span>
                <ArrowRight />
              </Link>
              <Link className="button button-outline" href={site.dashboard}>
                <span>Student Login</span>
              </Link>
            </div>

            {/* Sheryians Signature Hero Bento Card Deck */}
            <div className="shery-hero-deck" data-story-media>
              <div className="shery-deck-left">
                <CardSpotlight className="shery-deck-stat">
                  <div className="flex flex-col gap-1.5">
                    <span className="shery-deck-icon" aria-hidden="true">÷</span>
                    <strong>Live &amp; Recorded</strong>
                    <p>Learn directly from Swapnil and revise lessons anytime at your own pace.</p>
                  </div>
                </CardSpotlight>
                <CardSpotlight className="shery-deck-stat">
                  <div className="flex flex-col gap-1.5">
                    <span className="shery-deck-icon" aria-hidden="true">∑</span>
                    <strong>Mocks &amp; Doubts</strong>
                    <p>Topic-wise practice sets, full-length mock tests, and doubt clearing support.</p>
                  </div>
                </CardSpotlight>
                <CardSpotlight className="shery-deck-banner">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p>
                      Build your <span className="italic-accent">strongest</span> maths score with concept-based learning.
                    </p>
                    <Link className="shery-deck-banner-link" href={site.dashboard}>
                      <span>Student login</span>
                      <ArrowRight />
                    </Link>
                  </div>
                </CardSpotlight>
              </div>

              <div className="shery-deck-media-wrap">
                <Link className="shery-deck-media" href={site.catalogue} aria-label="Explore Maths With Swapnil courses">
                  <Image
                    src="/images/swapnil-hero.png"
                    alt="Swapnil, educator at Maths With Swapnil"
                    fill
                    sizes="(max-width: 900px) 100vw, 48vw"
                    priority
                    className="shery-deck-img"
                  />
                  <div className="shery-deck-overlay">
                    <span>Start Learning</span>
                    <span className="shery-deck-pill">
                      <span>Explore Courses</span>
                      <ArrowUpRight />
                    </span>
                  </div>
                </Link>
              </div>
            </div>
          </div>
          </SonarGrid>
        </section>

        {/* 2. Infinite Track Marquee */}
        <TrackMarquee />

        {/* 3. Compact 4-Column Courses Grid (Public Prices, No Login) */}
        <section className="shery-section shery-section-paper" id="courses" aria-labelledby="courses-title">
          <div className="container">
            <div className="shery-section-head" data-motion>
              <span className="shery-bracket-tag">
                <span className="cb tl" aria-hidden="true" />
                <span className="cb tr" aria-hidden="true" />
                <span className="cb bl" aria-hidden="true" />
                <span className="cb br" aria-hidden="true" />
                COURSES
              </span>
              <h2 id="courses-title">
                Popular Courses Built For <span className="italic-accent">Exam Results</span>
              </h2>
            </div>

            <CourseCardGrid />

            <div className="shery-center-cta" data-motion>
              <Link className="button button-red" href={site.catalogue} data-magnetic>
                <span>View All Courses</span>
                <ArrowRight />
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Dual Opposing Infinite Marquee */}
        <section className="shery-section shery-section-dark2" id="why" aria-labelledby="why-title">
          <div className="container">
            <div className="shery-section-head" data-motion>
              <span className="shery-bracket-tag">
                <span className="cb tl" aria-hidden="true" />
                <span className="cb tr" aria-hidden="true" />
                <span className="cb bl" aria-hidden="true" />
                <span className="cb br" aria-hidden="true" />
                WHY CHOOSE US
              </span>
              <h2 id="why-title">
                Why Students Choose <span className="italic-accent">Maths With Swapnil</span>
              </h2>
            </div>
          </div>

          <div className="dual-marquee-wrap" aria-label="Verified course features">
            <div className="dual-marquee-row">
              <div className="dual-marquee-track">
                {[...whyChooseItems, ...whyChooseItems].map((item, i) => (
                  <CardSpotlight
                    className="dual-marquee-card shrink-0"
                    key={`r1-${item.number}-${i}`}
                    aria-hidden={i >= whyChooseItems.length || undefined}
                  >
                    <span className="dual-card-num num">{item.number}</span>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </CardSpotlight>
                ))}
              </div>
            </div>
            <div className="dual-marquee-row is-reverse" aria-hidden="true">
              <div className="dual-marquee-track">
                {[...whyChooseItems.slice().reverse(), ...whyChooseItems.slice().reverse()].map((item, i) => (
                  <CardSpotlight
                    className="dual-marquee-card shrink-0"
                    key={`r2-${item.number}-${i}`}
                    aria-hidden="true"
                  >
                    <span className="dual-card-num num">{item.number}</span>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </CardSpotlight>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. YouTube 3-Card Depth Showcase */}
        <section className="shery-section shery-section-paper" aria-labelledby="yt-title">
          <div className="container">
            <div className="shery-section-head" data-motion>
              <span className="shery-bracket-tag">
                <span className="cb tl" aria-hidden="true" />
                <span className="cb tr" aria-hidden="true" />
                <span className="cb bl" aria-hidden="true" />
                <span className="cb br" aria-hidden="true" />
                YOUTUBE
              </span>
              <h2 id="yt-title">
                Free <span className="italic-accent">Tutorials</span> On Maths With Swapnil
              </h2>
            </div>

            <div className="shery-yt-showcase" data-story-step>
              <a className="shery-yt-side" href={site.social.youtube} target="_blank" rel="noopener noreferrer" data-story-child>
                <Image src="/images/course-aptitude-real.jpg" alt="Students learning aptitude strategies" fill sizes="30vw" loading="eager" />
                <div className="shery-yt-caption"><span>Aptitude &amp; Logic Walkthroughs</span></div>
              </a>

              <a className="shery-yt-featured" href={site.social.youtube} target="_blank" rel="noopener noreferrer" data-story-child>
                <Image src="/images/swapnil-portrait.jpeg" alt="Swapnil teaching mathematics on YouTube" fill sizes="44vw" loading="eager" />
                <div className="shery-yt-overlay">
                  <span className="shery-yt-play"><PlayIcon /></span>
                  <strong>Watch Concept Classes On YouTube</strong>
                  <span>Exam strategies &amp; step-by-step maths solutions</span>
                </div>
              </a>

              <a className="shery-yt-side" href={site.social.youtube} target="_blank" rel="noopener noreferrer" data-story-child>
                <Image src="/images/course-quant-real.jpg" alt="Students collaborating on quantitative maths" fill sizes="30vw" loading="eager" />
                <div className="shery-yt-caption"><span>Quantitative Concept Series</span></div>
              </a>
            </div>
          </div>
        </section>

        {/* 6. Bright White-Rose Bento Collage */}
        <section className="shery-collage-section" aria-labelledby="collage-title">
          <div className="container">
            <div className="shery-collage-head" data-motion>
              <span className="shery-bracket-tag is-light">
                <span className="cb tl" aria-hidden="true" />
                <span className="cb tr" aria-hidden="true" />
                <span className="cb bl" aria-hidden="true" />
                <span className="cb br" aria-hidden="true" />
                COMMUNITY
              </span>
              <h2 id="collage-title">
                Learn Smart. Practise Daily. <span className="italic-accent">Score Higher.</span>
              </h2>
              <Link className="button button-red" href={site.catalogue} data-magnetic>
                <span>Explore Courses</span>
                <ArrowRight />
              </Link>
            </div>

            <div className="mobile-collage-stack">
              <CaseStackScroll
                height="440px"
                tagline={['Concept first.', 'Built for Assam exams.']}
                ctaLabel="Explore courses"
                ctaHref="/courses"
                countLabel="tracks"
                cards={[
                  {
                    title: 'Meet Swapnil',
                    category: 'Kharguli, Guwahati',
                    image: '/images/swapnil-portrait.jpeg',
                    href: '/about'
                  },
                  {
                    title: 'Concept First',
                    category: 'Why before formulas',
                    href: '/approach'
                  },
                  {
                    title: 'ADRE Track',
                    category: 'Speed & accuracy',
                    image: '/images/course-adre-real.jpg',
                    href: '/courses/adre-maths-course'
                  },
                  {
                    title: '52 Video Classes',
                    category: 'Practice sets & mocks',
                    image: '/images/course-assam-real.jpg',
                    href: '/learn/adre-maths-course'
                  },
                  {
                    title: 'Student Portal',
                    category: 'Already enrolled?',
                    image: '/images/swapnil-hero.png',
                    href: site.dashboard
                  }
                ]}
              />
            </div>

            <div className="shery-collage-grid" data-story-step>
              <Link className="collage-tile tile-tall" href="/about" data-story-child>
                <Image src="/images/swapnil-portrait.jpeg" alt="Swapnil teaching mathematics" fill sizes="(max-width: 768px) 100vw, 33vw" loading="eager" />
                <span className="collage-arrow" aria-hidden="true"><ArrowUpRight /></span>
                <div className="collage-label">
                  <strong>Meet Swapnil</strong>
                  <span>Kharguli, Guwahati</span>
                </div>
              </Link>

              <Link className="collage-tile tile-accent" href="/approach" data-story-child>
                <span className="collage-arrow" aria-hidden="true"><ArrowUpRight /></span>
                <div className="collage-stat">
                  <strong className="italic-accent">Concept First</strong>
                  <span>Understand the why behind every formula rather than memorizing shortcuts.</span>
                </div>
              </Link>

              <Link className="collage-tile tile-media" href="/courses/adre-maths-course" data-story-child>
                <Image src="/images/course-adre-real.jpg" alt="Classroom session for ADRE exam" fill sizes="33vw" loading="eager" />
                <span className="collage-arrow" aria-hidden="true"><ArrowUpRight /></span>
                <div className="collage-label">
                  <strong>ADRE Track</strong>
                  <span>Speed &amp; accuracy</span>
                </div>
              </Link>

              <Link className="collage-tile tile-media" href="/learn/adre-maths-course" data-story-child>
                <Image src="/images/course-assam-real.jpg" alt="Study books for Assam government exams" fill sizes="33vw" loading="eager" />
                <span className="collage-arrow" aria-hidden="true"><ArrowUpRight /></span>
                <div className="collage-label">
                  <strong>52 Video Classes</strong>
                  <span>Practice sets &amp; mocks</span>
                </div>
              </Link>

              <Link className="collage-tile tile-wide" href={site.dashboard} data-story-child>
                <Image src="/images/swapnil-hero.png" alt="Swapnil interactive maths coaching" fill sizes="66vw" loading="eager" />
                <span className="collage-arrow" aria-hidden="true"><ArrowUpRight /></span>
                <div className="collage-label">
                  <strong>Already Enrolled?</strong>
                  <span>Open student portal</span>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* 7. Interactive Comparison StepStack */}
        <section className="shery-section shery-section-paper !pb-0" id="approach" aria-labelledby="compare-title">
          <div className="container pb-8">
            <div className="shery-section-head" data-motion>
              <span className="shery-bracket-tag">
                <span className="cb tl" aria-hidden="true" />
                <span className="cb tr" aria-hidden="true" />
                <span className="cb bl" aria-hidden="true" />
                <span className="cb br" aria-hidden="true" />
                COMPARISON
              </span>
              <h2 id="compare-title">
                What Sets Us <span className="italic-accent">Apart</span> From Others
              </h2>
            </div>
          </div>
          <ComparisonStepStack />
        </section>

        {/* 8. Dribbble-style Pill Morph FAQ Accordion */}
        <section className="shery-section shery-section-dark2" id="faq" aria-labelledby="faq-title">
          <div className="container shery-faq-wrap">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end" data-motion>
              <div>
                <h2 id="faq-title" className="text-4xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-6xl">
                  FAQ
                </h2>
              </div>
              <p className="max-w-xs text-xs leading-relaxed text-[var(--color-muted)] sm:text-sm">
                Answers about ADRE Maths, live &amp; recorded lectures, PDF notes, and student doubt support.
              </p>
            </div>
            <div className="ml-auto w-full max-w-3xl">
              <Faq />
            </div>
          </div>
        </section>

        {/* 9. Closing CTA */}
        <section className="shery-closing" id="contact" data-motion>
          <div className="closing-float-layer" aria-hidden="true">
            <div className="closing-float-card c1" data-float-card>
              <Image
                src="https://images.unsplash.com/photo-1508873699372-7aeab60b44ab?auto=format&fit=crop&w=640&q=75"
                alt=""
                fill
                sizes="210px"
              />
            </div>
            <div className="closing-float-card c2" data-float-card>
              <Image
                src="https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=640&q=75"
                alt=""
                fill
                sizes="210px"
              />
            </div>
            <div className="closing-float-card c3" data-float-card>
              <Image
                src="https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=640&q=75"
                alt=""
                fill
                sizes="210px"
              />
            </div>
            <div className="closing-float-card c4" data-float-card>
              <Image
                src="https://images.unsplash.com/photo-1636772523547-5577d04e8dc1?auto=format&fit=crop&w=640&q=75"
                alt=""
                fill
                sizes="210px"
              />
            </div>
          </div>

          <div className="container shery-closing-inner">
            <h2>
              Transform Your Exam Preparation With{' '}
              <span className="shery-select-box italic-accent">
                <span className="corner tl" aria-hidden="true" />
                <span className="corner tr" aria-hidden="true" />
                <span className="corner bl" aria-hidden="true" />
                <span className="corner br" aria-hidden="true" />
                Swapnil
              </span>
            </h2>
            <p>Kharguli, Guwahati · Concept-first maths for ADRE, aptitude and Assam government exams.</p>
            <div className="shery-hero-actions">
              <Link className="button button-red" href={site.catalogue} data-magnetic>
                <span>Explore Courses</span>
                <ArrowRight />
              </Link>
              <Link className="button button-outline" href={site.dashboard}>
                <span>Student Login</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </Motion>
  );
}
