import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseDetailTabs } from '@/components/CourseDetailTabs';
import { EnrollButton } from '@/components/EnrollButton';
import { Motion } from '@/components/Motion';
import { adreLessons } from '@/content/adre-lessons';
import { getSubjectBySlug } from '@/content/site';
import { fetchCourseDetailFromBackend, fetchCoursesFromBackend } from '@/lib/courses';
import { buildPageMetadata, SITE_NAME, SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const detail = await fetchCourseDetailFromBackend(slug);
  const subject = detail?.subject ?? getSubjectBySlug(slug);
  if (!subject) {
    return buildPageMetadata({
      title: 'Course Not Found',
      description: 'The requested course could not be found.',
      path: `/courses/${slug}`,
      noIndex: true
    });
  }
  return buildPageMetadata({
    title: subject.name,
    description: subject.overview,
    path: `/courses/${subject.slug}`,
    image: subject.image
  });
}

export default async function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [detail, allCourses] = await Promise.all([
    fetchCourseDetailFromBackend(slug),
    fetchCoursesFromBackend()
  ]);
  const subject = detail?.subject ?? getSubjectBySlug(slug);
  if (!subject) notFound();

  const otherCourses = allCourses.filter((s) => s.slug !== subject.slug);
  const lessonCount =
    detail !== null
      ? detail.lessons.length
      : subject.slug === 'adre'
        ? adreLessons.length
        : subject.modules.length;
  const courseJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: subject.name,
    description: subject.overview,
    url: `${SITE_URL}/courses/${subject.slug}`,
    image: `${SITE_URL}${subject.image}`,
    provider: {
      '@type': 'EducationalOrganization',
      name: SITE_NAME,
      url: SITE_URL
    },
    offers: {
      '@type': 'Offer',
      price: subject.price,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/courses/${subject.slug}`
    }
  };

  return (
    <Motion>
      <main id="main" className="course-detail-page">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(courseJsonLd).replace(/</g, '\\u003c')
          }}
        />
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
                <span className="detail-format">{lessonCount} lectures</span>
              </div>
              <h1 data-hero-reveal>{subject.name}</h1>
              <p className="detail-instructor" data-hero-reveal>
                Instructor: <strong>Swapnil Boruah</strong>
              </p>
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
                <EnrollButton
                  slug={subject.slug}
                  courseName={subject.name}
                  priceInr={subject.price}
                  initialEnrollEnabled={detail ? detail.enrollEnabled : true}
                />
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
            <CourseDetailTabs subject={subject} backendLessons={detail?.lessons} />
          </div>
        </section>

        {otherCourses.length > 0 ? (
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
        ) : null}
      </main>
    </Motion>
  );
}
