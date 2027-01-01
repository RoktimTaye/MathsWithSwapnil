'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, RefreshCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { ApiError, notesApi, type CourseNoteItem } from '@/lib/api';

export function NotePageViewer({ noteId }: { noteId: string }) {
  const [note, setNote] = useState<CourseNoteItem | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [metaLoading, setMetaLoading] = useState(true);
  const [imgLoading, setImgLoading] = useState(true);
  const [pageBlobUrl, setPageBlobUrl] = useState<string>('');
  const [imgError, setImgError] = useState('');
  const [accessDeniedStatus, setAccessDeniedStatus] = useState<401 | 403 | null>(null);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setMetaLoading(true);
      setError('');
      setAccessDeniedStatus(null);
    });

    notesApi
      .get(noteId)
      .then((res) => {
        if (!cancelled) setNote(res.note);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setAccessDeniedStatus(err.status);
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load note.');
      })
      .finally(() => {
        if (!cancelled) setMetaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [noteId, retryKey]);

  const totalPages = note?.pageCount ?? 1;

  const goPage = useCallback(
    (next: number) => {
      const clamped = Math.max(1, Math.min(totalPages, next));
      setPage((prev) => (prev === clamped ? prev : clamped));
    },
    [totalPages]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPage(page - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goPage(page + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, goPage]);

  useEffect(() => {
    if (!note) return;
    const controller = new AbortController();
    let objectUrl = '';

    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setImgLoading(true);
      setImgError('');
    });

    fetch(notesApi.pageImageUrl(note.id, page), {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            setPageBlobUrl('');
            setAccessDeniedStatus(res.status);
            return;
          }
          if (res.status === 429) {
            const retryAfter = res.headers.get('Retry-After');
            const waitText = retryAfter && /^\d+$/.test(retryAfter.trim()) ? ` ${retryAfter.trim()}s` : ' a moment';
            throw new Error(`Too many page requests. Please wait${waitText} and retry.`);
          }
          const data = await res.json().catch(() => null);
          const msg =
            (data && typeof data.error === 'string' && data.error) ||
            `Unable to load page (${res.status})`;
          throw new Error(msg);
        }
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPageBlobUrl(objectUrl);

        // Pre-warm next page in backend cache only after current page finishes
        if (page < totalPages) {
          fetch(notesApi.pageImageUrl(note.id, page + 1), {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal
          }).catch(() => {});
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setImgError(err instanceof Error ? err.message : 'Unable to load this page.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setImgLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [note, page, totalPages, retryKey]);

  if (metaLoading) {
    return (
      <div className="space-y-6 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading protected note">
        <div className="h-10 w-64 rounded-lg bg-black/10 dark:bg-white/10" />
        <div className="mx-auto h-[68vh] max-w-3xl rounded-lg bg-black/5 dark:bg-white/5" />
      </div>
    );
  }

  if (accessDeniedStatus) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <Lock className="mx-auto mb-4 h-10 w-10 text-[#ff0000]" aria-hidden="true" />
        <h2 className="text-xl font-bold">
          {accessDeniedStatus === 401 ? 'Sign in required' : 'Access not approved'}
        </h2>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
          {accessDeniedStatus === 401
            ? 'Please sign in with an approved account to view this note.'
            : 'Your account does not have permission to view this note.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={accessDeniedStatus === 401 ? `/login?returnTo=${encodeURIComponent(`/notes/${noteId}`)}` : '/notes'} className="button button-red">
            {accessDeniedStatus === 401 ? 'Sign in' : 'Back to Notes'}
          </Link>
        </div>
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="text-sm font-medium text-red-500" role="alert">{error || 'Note not found.'}</p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            className="button button-outline"
            onClick={() => setRetryKey((k) => k + 1)}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Retry</span>
          </button>
          <Link href="/notes" className="button button-outline">Back to Notes</Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="select-none pb-20"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Borderless top header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/notes"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-neutral-700 transition-colors hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Notes</span>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold sm:text-lg">{note.title}</h1>
            <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
              {note.folderName} · Page {page} of {totalPages}
            </p>
          </div>
        </div>

          <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(50, z - 20))}
            aria-label="Zoom out"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            <ZoomOut size={16} aria-hidden="true" />
          </button>
          <span className="min-w-[3rem] text-center text-xs font-semibold num">
            {zoom}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(240, z + 20))}
            aria-label="Zoom in"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            <ZoomIn size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            aria-label="Reset zoom"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/5 dark:text-neutral-400 dark:hover:bg-white/10"
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Plain white/dark borderless stage with center-side page buttons */}
      <div className="relative flex min-h-[65vh] items-center justify-center">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => goPage(page - 1)}
          aria-label="Previous page"
          className="fixed left-3 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-lg ring-1 ring-black/10 backdrop-blur transition-transform hover:scale-105 disabled:pointer-events-none disabled:opacity-25 dark:bg-[#1a1a1f]/90 dark:text-white dark:ring-white/15 sm:flex lg:left-8"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>

        <div className="flex w-full overflow-auto">
          {imgLoading && !imgError ? (
            <div className="mx-auto h-[68vh] w-full max-w-2xl animate-pulse motion-reduce:animate-none rounded-lg bg-black/5 dark:bg-white/5" />
          ) : imgError ? (
            <div className="mx-auto py-16 text-center">
              <p className="text-sm font-medium text-red-500" role="alert">{imgError}</p>
              <button
                type="button"
                className="button button-outline mt-3"
                onClick={() => setRetryKey((k) => k + 1)}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Retry Page</span>
              </button>
            </div>
          ) : pageBlobUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={pageBlobUrl}
              alt={`${note.title}, page ${page} of ${totalPages}`}
              draggable={false}
              style={{ width: `calc(min(92vw, 820px) * ${zoom / 100})`, maxWidth: 'none' }}
              className="mx-auto h-auto shrink-0 rounded-sm shadow-[0_8px_30px_rgba(0,0,0,0.08)] transition-[width] duration-150 ease-out motion-reduce:transition-none dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
            />
          ) : null}
        </div>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => goPage(page + 1)}
          aria-label="Next page"
          className="fixed right-3 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-lg ring-1 ring-black/10 backdrop-blur transition-transform hover:scale-105 disabled:pointer-events-none disabled:opacity-25 dark:bg-[#1a1a1f]/90 dark:text-white dark:ring-white/15 sm:flex lg:right-8"
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>

      {/* Centered floating bottom bar for easy page switching & zoom */}
      <div className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 shadow-xl ring-1 ring-black/10 backdrop-blur dark:bg-[#1a1a1f]/95 dark:ring-white/15">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => goPage(page - 1)}
          aria-label="Previous page"
          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-35 dark:text-white dark:hover:bg-white/10"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Prev</span>
        </button>
        <span className="min-w-[3.5rem] text-center text-xs font-semibold text-neutral-700 num dark:text-neutral-200">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => goPage(page + 1)}
          aria-label="Next page"
          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-35 dark:text-white dark:hover:bg-white/10"
        >
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>

        <span className="mx-1 h-4 w-px bg-black/15 dark:bg-white/15" aria-hidden="true" />

        <button
          type="button"
          disabled={zoom <= 50}
          onClick={() => setZoom((z) => Math.max(50, z - 20))}
          aria-label="Zoom out"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-800 transition-colors hover:bg-black/5 disabled:opacity-35 dark:text-neutral-100 dark:hover:bg-white/10"
        >
          <ZoomOut size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(100)}
          aria-label="Reset zoom to 100%"
          className="min-w-[2.75rem] cursor-pointer rounded-full px-1 py-1 text-center text-xs font-semibold text-neutral-700 hover:bg-black/5 num dark:text-neutral-200 dark:hover:bg-white/10"
        >
          {zoom}%
        </button>
        <button
          type="button"
          disabled={zoom >= 240}
          onClick={() => setZoom((z) => Math.min(240, z + 20))}
          aria-label="Zoom in"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-800 transition-colors hover:bg-black/5 disabled:opacity-35 dark:text-neutral-100 dark:hover:bg-white/10"
        >
          <ZoomIn size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
