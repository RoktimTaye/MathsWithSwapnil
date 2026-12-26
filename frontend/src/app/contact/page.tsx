import type { Metadata } from 'next';
import Link from 'next/link';
import { Motion } from '@/components/Motion';
import { StoryHero } from '@/components/StoryHero';
import { site } from '@/content/site';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact',
  description: 'Contact Maths With Swapnil in Kharguli, Guwahati for ADRE Maths Course enquiries and student support.',
  path: '/contact'
});

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ContactPage() {
  return (
    <Motion>
      <main id="main" className="story-page">
        <StoryHero
          index="05"
          label="Contact"
          title={<>Let’s find<br />your next step.</>}
          description="Have a question about course options or getting started? Reach Swapnil through email or phone."
          image={{ src: '/images/course-aptitude-real.jpg', alt: 'Students attending a session at Maths With Swapnil' }}
        />

        <section className="page-section section-pad">
          <div className="container contact-route-grid">
            <div className="faq-route-intro" data-motion>
              <h2>Choose the way that works for you.</h2>
              <p>For current course information, the catalogue is the quickest place to start.</p>
            </div>
            <div className="contact-route-list" data-story-step>
              <a className="contact-route" data-story-child href={site.contact}>
                <span>Email</span>
                <strong>{site.email}</strong>
              </a>
              <a className="contact-route" data-story-child href={site.phoneHref}>
                <span>Call</span>
                <strong>{site.phone}</strong>
              </a>
              <div className="contact-route contact-route-static" data-story-child>
                <span>Location</span>
                <strong>{site.location}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="story-band" data-story-step>
          <div className="container">
            <h2 data-story-child>Already learning with us?</h2>
            <p data-story-child>Student login opens the existing learning dashboard.</p>
            <Link className="button button-light" data-story-child href={site.dashboard}>
              <span>Student login</span>
              <ArrowIcon />
            </Link>
          </div>
        </section>
      </main>
    </Motion>
  );
}
