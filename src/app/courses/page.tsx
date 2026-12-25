import type { Metadata } from 'next';
import Link from 'next/link';
import { CourseCardGrid } from '@/components/CourseCardGrid';
import { Motion } from '@/components/Motion';
import { StoryHero } from '@/components/StoryHero';
import { site } from '@/content/site';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Courses',
  description: 'Explore the ADRE Maths Course with 52 structured classes, live & recorded sessions, PDF notes, and exam practice.',
  path: '/courses'
});

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function CoursesPage() {
  return (
    <Motion>
      <main id="main" className="story-page">
        <StoryHero
          index="01"
          label="Choose your starting point"
          title={<>Find the path<br />that fits.</>}
          description="Explore the current mathematics learning options, then open the catalogue for course formats and availability."
          image={{ src: '/images/swapnil-hero.png', alt: 'Swapnil teaching mathematics' }}
          action={
            <Link className="button button-red" href="/login">
              <span>Student Portal</span>
              <ArrowIcon />
            </Link>
          }
        />

        <section className="page-section section-pad">
          <div className="container">
            <div className="page-section-heading" data-motion>
              <h2>Start with the area you need.</h2>
              <p>Choose a track below to view the latest courses in the existing catalogue.</p>
            </div>
            <CourseCardGrid />
          </div>
        </section>

        <section className="story-band" data-story-step>
          <div className="container">
            <h2 data-story-child>One concept. One clear next step.</h2>
            <p data-story-child>Review each course listing for its current syllabus, learning format and access details.</p>
            <Link className="button button-light" data-story-child href={site.dashboard}>
              <span>Start learning</span>
              <ArrowIcon />
            </Link>
          </div>
        </section>

        <section className="page-end section-pad" data-story-step>
          <div className="container page-end-inner">
            <h2 data-story-child>Need help choosing?</h2>
            <Link className="text-link" data-story-child href="/contact">Ask Swapnil a question</Link>
          </div>
        </section>
      </main>
    </Motion>
  );
}
