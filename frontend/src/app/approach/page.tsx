import type { Metadata } from 'next';
import Link from 'next/link';
import { Motion } from '@/components/Motion';
import { StoryHero } from '@/components/StoryHero';
import SkewCards from '@/components/ui/gradient-card-showcase';
import { methodSteps, site } from '@/content/site';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Our Approach',
  description: 'A concept-first approach to mastering ADRE and competitive exam mathematics through guided practice and speed drills.',
  path: '/approach'
});

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ApproachPage() {
  return (
    <Motion>
      <main id="main" className="story-page">
        <StoryHero
          index="02"
          label="Our approach"
          title={<>Make sense<br />of the method.</>}
          description="Mathematics feels more manageable when the reasoning is clear. Learn the idea, see how it works and practise it step by step."
          image={{ src: '/images/course-adre-real.jpg', alt: 'Students learning step-by-step mathematics in class' }}
          action={
            <Link className="button button-red" href={site.catalogue}>
              <span>Find a course</span>
              <ArrowIcon />
            </Link>
          }
        />

        <section className="page-section section-pad">
          <div className="container">
            <div className="page-section-heading" data-motion>
              <h2>From concept to question.</h2>
              <p>Each stage gives the next one a stronger foundation.</p>
            </div>
            <SkewCards
              cards={methodSteps.map((step, i) => ({
                number: step.number,
                title: step.title,
                desc: step.detail,
                href: i === 0 ? '/courses' : i === 1 ? '/courses/adre' : '/learn/adre',
                ctaLabel: i === 0 ? 'Explore courses' : i === 1 ? 'View ADRE track' : 'Open player',
                gradientFrom: i === 0 ? '#ff0000' : i === 1 ? '#cc0000' : '#ff3b30',
                gradientTo: i === 0 ? '#ff6b35' : i === 1 ? '#ff0058' : '#ffbc00'
              }))}
            />
          </div>
        </section>

        <section className="story-band" data-story-step>
          <div className="container">
            <h2 data-story-child>Understand the why. Then take the next step.</h2>
            <p data-story-child>Swapnil’s lessons focus on clear concepts, steady practice and exam-aware preparation.</p>
            <Link className="button button-light" data-story-child href="/about">
              <span>Meet Swapnil</span>
              <ArrowIcon />
            </Link>
          </div>
        </section>

        <section className="page-end section-pad" data-story-step>
          <div className="container page-end-inner">
            <h2 data-story-child>Ready to begin?</h2>
            <Link className="button button-red" data-story-child href={site.catalogue}>
              <span>Explore courses</span>
              <ArrowIcon />
            </Link>
          </div>
        </section>
      </main>
    </Motion>
  );
}
