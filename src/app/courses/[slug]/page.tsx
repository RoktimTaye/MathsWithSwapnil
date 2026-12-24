import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Motion } from '@/components/Motion';
import { getSubjectBySlug, subjects } from '@/content/site';

export function generateStaticParams() {
  return subjects.map((subject) => ({ slug: subject.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const subject = getSubjectBySlug(slug);
  if (!subject) return { title: 'Course Not Found | Maths With Swapnil' };
  return {
    title: `${subject.name} | Maths With Swapnil`,
    description: subject.overview
  };
}

function ArrowRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const subject = getSubjectBySlug(slug);
  if (!subject) notFound();

  const otherCourses = subjects.filter((s) => s.slug !== subject.slug);

  return (
    <Motion>
      <main id="main" className="course-detail-page">
        <section className="detail-hero" data-story-hero>
          <div className="container detail-hero-grid">
            <div className="detail-hero-copy">
              <Link href="/courses" className="detail-back" data-hero-reveal>
                Back to all courses
              </Link>
              <div className="detail-badges" data-hero-reveal>
                <span className="shery-bracket-tag">
                  <span className="cb tl" aria-hidden="true" />
                  <span className="cb tr" aria-hidden="true" />
                  <span className="cb bl" aria-hidden="true" />
                  <span className="cb br" aria-hidden="true" />
                  {subject.tag}
                </span>
                <span className="detail-format">{subject.format}</span>
              </div>
              <h1 data-hero-reveal>
                {subject.name}
              </h1>
              <div className="detail-price-row num" data-hero-reveal>
                <strong className="detail-price-current">₹{subject.price}</strong>
                <span className="detail-price-original">₹{subject.originalPrice}</span>
                <span className="detail-price-off">
                  {Math.round(((subject.originalPrice - subject.price) / subject.originalPrice) * 100)}% OFF
                </span>
                {subject.students ? <span className="detail-enrolled">{subject.students} enrolled · {subject.views} views</span> : null}
              </div>
              <p className="detail-overview" data-hero-reveal>
                {subject.overview}
              </p>
              <div className="detail-actions" data-hero-reveal>
                <Link href="/login" className="button button-red" data-magnetic>
                  <span>Enroll via Student Portal</span>
                  <ArrowRight />
                </Link>
                <Link href="/contact" className="button button-outline">
                  <span>Ask Swapnil</span>
                </Link>
              </div>
            </div>

            <div className="detail-hero-media" data-story-media>
              <Image
                src={subject.image}
                alt={subject.alt}
                fill
                sizes="(max-width: 900px) 100vw, 48vw"
                priority
              />
            </div>
          </div>
        </section>

        <section className="shery-section shery-section-dark2">
          <div className="container">
            <div className="shery-section-head" data-motion>
              <span className="shery-bracket-tag">
                <span className="cb tl" aria-hidden="true" />
                <span className="cb tr" aria-hidden="true" />
                <span className="cb bl" aria-hidden="true" />
                <span className="cb br" aria-hidden="true" />
                SYLLABUS
              </span>
              <h2>
                Core <span className="italic-accent">modules</span> inside this track
              </h2>
            </div>

            <ol className="detail-module-list" data-story-step>
              {subject.modules.map((mod, idx) => (
                <li className="detail-module-item" key={mod} data-story-child>
                  <span className="num">0{idx + 1}</span>
                  <h3>{mod}</h3>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="shery-section shery-section-paper">
          <div className="container">
            <div className="shery-section-head" data-motion>
              <h2>
                Explore other <span className="italic-accent">tracks</span>
              </h2>
            </div>
            <div className="other-courses-grid" data-story-step>
              {otherCourses.map((item) => (
                <Link key={item.slug} href={`/courses/${item.slug}`} className="other-course-card" data-story-child>
                  <span className="num">{item.number}</span>
                  <h3>{item.name}</h3>
                  <p>{item.detail}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </Motion>
  );
}
