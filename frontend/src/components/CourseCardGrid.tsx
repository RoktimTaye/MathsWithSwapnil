'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { subjects, type Subject } from '@/content/site';
import { coursesApi } from '@/lib/api';
import { mapBackendCourseToSubject } from '@/lib/courses';

type SortKey = 'newest' | 'oldest' | 'price-high' | 'price-low' | 'most-viewed';

const sortOptions: { key: SortKey; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'oldest', label: 'Oldest' },
  { key: 'price-high', label: 'Price high' },
  { key: 'price-low', label: 'Price low' },
  { key: 'most-viewed', label: 'Most Viewed' }
];

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function CourseCardGrid({ initialCourses }: { initialCourses?: Subject[] }) {
  const [sort, setSort] = useState<SortKey>('newest');
  const [courses, setCourses] = useState<Subject[]>(
    initialCourses && initialCourses.length > 0 ? initialCourses : [...subjects]
  );
  const [loaded, setLoaded] = useState(
    Boolean(initialCourses && initialCourses.length > 0) || subjects.length > 0
  );
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    coursesApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const mapped = (res.courses ?? []).map((c, idx) => mapBackendCourseToSubject(c, idx));
        setCourses(mapped);
        setLoadError(false);
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(true);
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const sortedSubjects = useMemo(() => {
    const list = [...courses];
    switch (sort) {
      case 'oldest':
        return list.sort((a, b) => a.order - b.order);
      case 'price-high':
        return list.sort((a, b) => b.price - a.price);
      case 'price-low':
        return list.sort((a, b) => a.price - b.price);
      case 'most-viewed':
        return list.sort((a, b) => b.views - a.views);
      case 'newest':
      default:
        return list.sort((a, b) => b.order - a.order);
    }
  }, [courses, sort]);

  return (
    <div>
      <div className="course-filter-bar" role="group" aria-label="Sort courses">
        {sortOptions.map((opt) => (
          <button
            key={opt.key}
            type="button"
            aria-pressed={sort === opt.key}
            className={`course-filter-pill${sort === opt.key ? ' is-active' : ''}`}
            onClick={() => setSort(opt.key)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {!loaded ? (
        <div
          className="shery-course-grid is-single animate-pulse motion-reduce:animate-none"
          aria-busy="true"
          aria-label="Loading courses"
        >
          <div className="shery-course-card">
            <div className="shery-course-media bg-[var(--color-rule)]" />
            <div className="shery-course-body">
              <div className="h-5 w-2/3 rounded bg-[var(--color-rule)]" />
              <div className="h-3.5 w-1/2 rounded bg-[var(--color-rule)]" />
              <div className="h-8 w-full rounded bg-[var(--color-rule)]" />
              <div className="flex items-center justify-between pt-2">
                <div className="h-6 w-24 rounded bg-[var(--color-rule)]" />
                <div className="h-8 w-24 rounded-full bg-[var(--color-rule)]" />
              </div>
            </div>
          </div>
        </div>
      ) : loadError && sortedSubjects.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] px-6 py-10 text-center">
          <p className="text-sm font-medium text-red-500" role="alert">
            Unable to load courses right now.
          </p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Please check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => {
              setLoaded(false);
              setLoadError(false);
              setRetryKey((k) => k + 1);
            }}
            className="button button-outline mt-4"
          >
            Retry
          </button>
        </div>
      ) : sortedSubjects.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] px-6 py-10 text-center">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            No courses published yet.
          </p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            New courses will appear here soon.
          </p>
        </div>
      ) : (
        <div className={`shery-course-grid${sortedSubjects.length === 1 ? ' is-single' : ''}`} data-story-step>
        {sortedSubjects.map((subject) => {
          const discount =
            subject.originalPrice > subject.price && subject.originalPrice > 0
              ? Math.round(((subject.originalPrice - subject.price) / subject.originalPrice) * 100)
              : 0;
          return (
            <Link
              className="shery-course-card"
              data-story-child
              data-tilt-card
              href={`/courses/${subject.slug}`}
              key={subject.slug}
              aria-label={`Open ${subject.name} — ₹${subject.price}`}
            >
              <div className="shery-course-media">
                <Image
                  src={subject.image}
                  alt={subject.alt}
                  fill
                  sizes="(max-width: 720px) 100vw, 50vw"
                  className="shery-course-img"
                  loading="eager"
                />
                {subject.isLive ? (
                  <span className="shery-live-badge">
                    <span className="live-dot" aria-hidden="true" />
                    LIVE
                  </span>
                ) : null}
                <span className="shery-course-arrow" aria-hidden="true">
                  <ArrowIcon />
                </span>
                <span className="shery-course-badge">
                  {subject.category === subject.tag
                    ? subject.category
                    : `${subject.category} · ${subject.tag}`}
                </span>
              </div>

              <div className="shery-course-body">
                <h3>{subject.name}</h3>
                <p>{subject.detail}</p>

                <div className="shery-course-stats num">
                  {subject.students ? (
                    <span>
                      <UsersIcon />
                      {subject.students} enrolled
                    </span>
                  ) : (
                    <span>{subject.format}</span>
                  )}
                  <span>
                    <EyeIcon />
                    {subject.views} views
                  </span>
                </div>

                <div className="shery-course-footer">
                  <div className="shery-course-price-block num">
                    {discount > 0 ? (
                      <span className="price-original">₹{subject.originalPrice}</span>
                    ) : null}
                    <strong className="price-current">₹{subject.price}</strong>
                    {discount > 0 ? <span className="price-off">{discount}% OFF</span> : null}
                  </div>
                  <span className="shery-course-cta">View Course</span>
                </div>
              </div>
            </Link>
          );
        })}
        </div>
      )}
    </div>
  );
}
