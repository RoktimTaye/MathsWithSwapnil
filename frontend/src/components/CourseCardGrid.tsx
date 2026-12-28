'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { subjects } from '@/content/site';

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

export function CourseCardGrid() {
  const [sort, setSort] = useState<SortKey>('newest');

  const sortedSubjects = useMemo(() => {
    const list = [...subjects];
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
  }, [sort]);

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

      {sortedSubjects.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] px-6 py-10 text-center">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            No courses published yet.
          </p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Courses added from WordPress will appear here automatically.
          </p>
        </div>
      ) : (
        <div className={`shery-course-grid${sortedSubjects.length === 1 ? ' is-single' : ''}`} data-story-step>
        {sortedSubjects.map((subject) => {
          const discount = Math.round(((subject.originalPrice - subject.price) / subject.originalPrice) * 100);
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
                <span className="shery-course-badge">{subject.category} · {subject.tag}</span>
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
                    <span className="price-original">₹{subject.originalPrice}</span>
                    <strong className="price-current">₹{subject.price}</strong>
                    <span className="price-off">{discount}% OFF</span>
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
