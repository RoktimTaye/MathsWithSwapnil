'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BookOpen, FileText, FolderOpen, Lock, RefreshCw, Search } from 'lucide-react';
import { ApiError, notesApi, type CourseNoteFolder, type CourseNoteItem } from '@/lib/api';

export function NotesLibrary() {
  const [folders, setFolders] = useState<CourseNoteFolder[]>([]);
  const [notes, setNotes] = useState<CourseNoteItem[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [accessDeniedStatus, setAccessDeniedStatus] = useState<401 | 403 | null>(null);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setLoading(true);
      setError('');
      setAccessDeniedStatus(null);
    });

    notesApi
      .list()
      .then((res) => {
        if (cancelled) return;
        setFolders(res.folders ?? []);
        setNotes(res.notes ?? []);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setAccessDeniedStatus(err.status);
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load course notes.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (selectedFolder !== 'all' && n.courseSlug !== selectedFolder) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.folderName.toLowerCase().includes(q)
      );
    });
  }, [notes, selectedFolder, query]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading course notes">
        <div className="h-10 w-64 rounded-lg bg-[var(--color-rule)]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-36 rounded-xl bg-[var(--color-rule)]" />
          <div className="h-36 rounded-xl bg-[var(--color-rule)]" />
          <div className="h-36 rounded-xl bg-[var(--color-rule)]" />
        </div>
      </div>
    );
  }

  if (accessDeniedStatus) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-8 text-center">
        <Lock className="mx-auto mb-4 h-10 w-10 text-[var(--color-accent)]" aria-hidden="true" />
        <h2 className="text-xl font-bold text-[var(--color-ink)]">
          {accessDeniedStatus === 401 ? 'Sign in required' : 'Access not approved'}
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          {accessDeniedStatus === 401
            ? 'Sign in with your approved Google account or student login to read protected course notes.'
            : 'Your account is signed in, but is not on the approved Course Notes allowlist or active course enrollment yet.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {accessDeniedStatus === 401 ? (
            <Link href="/login?returnTo=/notes" className="button button-red">
              Sign in to Continue
            </Link>
          ) : (
            <Link href="/courses" className="button button-red">
              Browse Courses
            </Link>
          )}
          <Link href="/" className="button button-outline">
            Back Home
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-500/30 bg-[var(--color-surface-card)] p-8 text-center">
        <p className="text-sm font-medium text-red-500" role="alert">{error}</p>
        <button
          type="button"
          className="button button-outline mt-4"
          onClick={() => setRetryKey((k) => k + 1)}
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes or courses..."
            aria-label="Search course notes"
            className="h-11 w-full rounded-xl border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] pl-10 pr-4 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by course folder">
          <button
            type="button"
            aria-pressed={selectedFolder === 'all'}
            onClick={() => setSelectedFolder('all')}
            className={`course-filter-pill${selectedFolder === 'all' ? ' is-active' : ''}`}
          >
            All ({notes.length})
          </button>
          {folders.map((folder) => (
            <button
              key={folder.slug}
              type="button"
              aria-pressed={selectedFolder === folder.slug}
              onClick={() => setSelectedFolder(folder.slug)}
              className={`course-filter-pill${selectedFolder === folder.slug ? ' is-active' : ''}`}
            >
              {folder.name} ({folder.count})
            </button>
          ))}
        </div>
      </div>

      {filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-10 text-center">
          <FolderOpen className="mx-auto mb-3 h-9 w-9 text-[var(--color-muted)]" aria-hidden="true" />
          <p className="text-base font-semibold text-[var(--color-ink)]">
            {notes.length === 0 ? 'No course notes available yet' : 'No matching notes found'}
          </p>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {notes.length === 0
              ? 'PDFs uploaded by your instructor will appear here automatically.'
              : 'Try clearing your search or selecting another course folder.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => (
            <Link
              key={note.id}
              href={`/notes/${note.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-5 transition-colors hover:border-[var(--color-accent)]"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-accent)]">
                    <BookOpen size={13} aria-hidden="true" />
                    {note.folderName}
                  </span>
                  {note.pageCount ? (
                    <span className="text-xs font-medium text-[var(--color-muted)] num">
                      {note.pageCount} {note.pageCount === 1 ? 'page' : 'pages'}
                    </span>
                  ) : null}
                </div>
                <h2 className="text-base font-bold text-[var(--color-ink)] group-hover:text-[var(--color-accent)]">
                  {note.title}
                </h2>
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[var(--color-muted)]">
                <FileText size={14} aria-hidden="true" />
                <span>Read protected note →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
