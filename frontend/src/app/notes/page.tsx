import type { Metadata } from 'next';
import { NotesLibrary } from '@/components/NotesLibrary';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Course Notes',
  description: 'Protected, watermarked course PDF notes for approved students.',
  path: '/notes',
  noIndex: true
});

export default function NotesPage() {
  return (
    <main id="main" className="min-h-[80vh] bg-[var(--color-paper)] py-10">
      <div className="container space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--color-accent)]">Protected Library</p>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            Course Notes
          </h1>
          <p className="max-w-xl text-sm text-[var(--color-muted)]">
            Browse course folders and read watermarked study notes directly in your browser.
          </p>
        </div>
        <NotesLibrary />
      </div>
    </main>
  );
}
