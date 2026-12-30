import type { Metadata } from 'next';
import { NotePageViewer } from '@/components/NotePageViewer';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Read Course Note',
  description: 'Protected page-by-page course note viewer.',
  path: '/notes',
  noIndex: true
});

export default async function NoteDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main id="main" className="min-h-[85vh] bg-white py-5 text-[#141416] dark:bg-[#0d0d10] dark:text-[#f8fafc] sm:py-8">
      <div className="container">
        <NotePageViewer noteId={id} />
      </div>
    </main>
  );
}
