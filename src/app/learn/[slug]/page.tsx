import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CoursePlayer } from '@/components/CoursePlayer';
import { getSubjectBySlug, subjects } from '@/content/site';
import { buildPageMetadata } from '@/lib/seo';

export function generateStaticParams() {
  return subjects.map((subject) => ({ slug: subject.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const subject = getSubjectBySlug(slug);
  if (!subject) {
    return buildPageMetadata({
      title: 'Course Player',
      description: 'Student course player.',
      path: `/learn/${slug}`,
      noIndex: true
    });
  }
  return buildPageMetadata({
    title: `${subject.name} Player`,
    description: subject.overview,
    path: `/learn/${subject.slug}`,
    image: subject.image,
    noIndex: true
  });
}

export default async function LearnCoursePage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string | string[] }>;
}) {
  const { slug } = await params;
  const resolvedSearch = await searchParams;
  const rawLesson = resolvedSearch.lesson;
  const initialLessonId = Array.isArray(rawLesson) ? rawLesson[0] : rawLesson;

  const subject = getSubjectBySlug(slug);
  if (!subject) notFound();

  return (
    <main id="main" className="learn-page">
      <div className="container">
        <CoursePlayer
          key={`${subject.slug}-${initialLessonId ?? 'default'}`}
          subject={subject}
          initialLessonId={initialLessonId}
        />
      </div>
    </main>
  );
}
