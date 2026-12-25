import type { Metadata } from 'next';
import Link from 'next/link';
import { Faq } from '@/components/Faq';
import { Motion } from '@/components/Motion';
import { StoryHero } from '@/components/StoryHero';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'FAQ',
  description: 'Answers to common questions about the ADRE Maths Course, recorded access, PDF notes, and student doubt support.',
  path: '/faq'
});

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function FaqPage() {
  return (
    <Motion>
      <main id="main" className="story-page">
        <StoryHero
          index="04"
          label="Questions, answered"
          title={<>Start with<br />a clear answer.</>}
          description="A few useful details about course choices, learning formats and getting in touch."
          image={{ src: '/images/course-quant-real.jpg', alt: 'Students collaborating and discussing course questions' }}
        />

        <section className="page-section section-pad">
          <div className="container faq-route-grid">
            <div className="faq-route-intro" data-motion>
              <h2>Questions, answered.</h2>
              <p>Course availability and formats can change. The catalogue has current course-specific information.</p>
              <Link className="text-link" href="/courses">Browse courses</Link>
            </div>
            <Faq />
          </div>
        </section>

        <section className="story-band" data-story-step>
          <div className="container">
            <h2 data-story-child>Still need a hand?</h2>
            <p data-story-child>Send your question and Swapnil can point you toward the right next step.</p>
            <Link className="button button-light" data-story-child href="/contact">
              <span>Contact Swapnil</span>
              <ArrowIcon />
            </Link>
          </div>
        </section>
      </main>
    </Motion>
  );
}
