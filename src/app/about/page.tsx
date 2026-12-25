import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Motion } from '@/components/Motion';
import { StoryHero } from '@/components/StoryHero';
import { site } from '@/content/site';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'About Swapnil Boruah',
  description: 'Meet Swapnil Boruah, mathematics educator in Guwahati helping ADRE and Assam government exam aspirants build clarity and speed.',
  path: '/about',
  image: '/images/swapnil-portrait.jpeg'
});

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AboutPage() {
  return (
    <Motion>
      <main id="main" className="story-page">
        <StoryHero
          index="03"
          label="About Swapnil"
          title={<>Maths should<br />make sense.</>}
          description="I teach mathematics through clear concepts, steady practice and exam-focused preparation. The goal is to help you move from uncertainty to understanding."
          image={{ src: '/images/swapnil-portrait.jpeg', alt: 'Swapnil, mathematics educator' }}
          action={
            <Link className="button button-red" href="/contact">
              <span>Get in touch</span>
              <ArrowIcon />
            </Link>
          }
        />

        <section className="page-section section-pad about-story" data-story-step>
          <div className="container about-story-grid">
            <div className="about-story-photo" data-story-child>
              <Image
                src="/images/swapnil-hero.png"
                alt="Swapnil teaching mathematics"
                fill
                sizes="(max-width: 980px) 100vw, 38vw"
                loading="eager"
              />
            </div>
            <div className="about-story-copy">
              <h2 data-story-child>Clear thinking, one step at a time.</h2>
              <p data-story-child>Maths With Swapnil is a learning space for students preparing for ADRE, Assam government exams, aptitude and quantitative mathematics assessments.</p>
              <p data-story-child>Lessons are shaped around understanding the method, practising it carefully and returning to the ideas that need more time.</p>
              <Link className="text-link" data-story-child href="/approach">See the teaching approach</Link>
            </div>
          </div>
        </section>

        <section className="story-band" data-story-step>
          <div className="container">
            <h2 data-story-child>Ask a question. Find your next step.</h2>
            <p data-story-child>Based in {site.location}, {site.region}. For course and learning enquiries, reach Swapnil directly.</p>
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
