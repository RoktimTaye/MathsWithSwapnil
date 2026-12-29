'use client';

import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Heart, PlayCircle, Share2, Check } from 'lucide-react';
import { adreBenefits, adreIncludes, adreLessons } from '@/content/adre-lessons';
import type { Subject } from '@/content/site';
import type { BackendLesson } from '@/lib/api';

const DETAIL_TABS = ['description', 'curriculum'] as const;
type DetailTab = (typeof DETAIL_TABS)[number];

export function CourseDetailTabs({
  subject,
  backendLessons
}: {
  subject: Subject;
  backendLessons?: BackendLesson[];
}) {
  const [tab, setTab] = useState<DetailTab>('description');
  const tabRefs = useRef<Record<DetailTab, HTMLButtonElement | null>>({
    description: null,
    curriculum: null
  });
  const [moduleOpen, setModuleOpen] = useState(true);
  const [wishlisted, setWishlisted] = useState(false);
  const [copied, setCopied] = useState(false);

  const lessons =
    backendLessons !== undefined
      ? backendLessons.map((l, idx) => ({
          id: l.id,
          number: idx + 1,
          title: l.title,
          duration: l.durationLabel || (l.postType === 'stm-quizzes' ? 'Quiz' : 'Video lesson'),
          isFreePreview: l.isFreePreview
        }))
      : subject.slug === 'adre'
        ? adreLessons
        : subject.modules.map((title, idx) => ({
            id: `${subject.slug}-${idx + 1}`,
            number: idx + 1,
            title,
            duration: 'Video lesson',
            isFreePreview: idx === 0
          }));

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: DetailTab) {
    const idx = DETAIL_TABS.indexOf(current);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % DETAIL_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + DETAIL_TABS.length) % DETAIL_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = DETAIL_TABS.length - 1;
    else return;

    e.preventDefault();
    const nextTab = DETAIL_TABS[nextIdx];
    setTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  return (
    <div className="detail-tabs-wrap">
      <div className="detail-top-actions">
        <button
          type="button"
          className={`detail-util-btn${wishlisted ? ' is-active' : ''}`}
          onClick={() => setWishlisted(!wishlisted)}
          aria-pressed={wishlisted}
        >
          <Heart size={15} fill={wishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
          <span>{wishlisted ? 'Saved to wishlist' : 'Add to wishlist'}</span>
        </button>
        <button type="button" className="detail-util-btn" onClick={handleShare}>
          {copied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
          <span>{copied ? 'Link copied' : 'Share'}</span>
        </button>
      </div>

      <div className="detail-tab-bar" role="tablist" aria-label="Course sections">
        <button
          ref={(el) => { tabRefs.current.description = el; }}
          id="course-tab-description"
          type="button"
          role="tab"
          aria-selected={tab === 'description'}
          aria-controls="course-panel-description"
          tabIndex={tab === 'description' ? 0 : -1}
          className={tab === 'description' ? 'is-active' : ''}
          onClick={() => setTab('description')}
          onKeyDown={(e) => handleTabKeyDown(e, 'description')}
        >
          Description
        </button>
        <button
          ref={(el) => { tabRefs.current.curriculum = el; }}
          id="course-tab-curriculum"
          type="button"
          role="tab"
          aria-selected={tab === 'curriculum'}
          aria-controls="course-panel-curriculum"
          tabIndex={tab === 'curriculum' ? 0 : -1}
          className={tab === 'curriculum' ? 'is-active' : ''}
          onClick={() => setTab('curriculum')}
          onKeyDown={(e) => handleTabKeyDown(e, 'curriculum')}
        >
          Curriculum ({lessons.length})
        </button>
      </div>

      {tab === 'description' ? (
        <div
          id="course-panel-description"
          role="tabpanel"
          aria-labelledby="course-tab-description"
          tabIndex={0}
          className="detail-panel-grid"
        >
          <div className="detail-panel-card">
            <h3>Course Includes</h3>
            <ul>
              {(subject.slug === 'adre' ? adreIncludes : subject.modules).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="detail-panel-card">
            <h3>What You&apos;ll Get</h3>
            <ul>
              {adreBenefits.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div
          id="course-panel-curriculum"
          role="tabpanel"
          aria-labelledby="course-tab-curriculum"
          className="detail-curriculum"
        >
          <button
            type="button"
            className="curriculum-module-head"
            aria-expanded={moduleOpen}
            onClick={() => setModuleOpen(!moduleOpen)}
          >
            <span>
              {subject.slug === 'adre' ? 'ADRE Basic Mathematics Class' : `${subject.name} Modules`} ({lessons.length} lectures)
            </span>
            {moduleOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {moduleOpen ? (
            <ol className="curriculum-lesson-list">
              {lessons.map((lesson) => (
                <li key={lesson.id} className="curriculum-lesson-row">
                  <span className="curriculum-num num">{lesson.number}</span>
                  <PlayCircle size={16} className="curriculum-play-icon" aria-hidden="true" />
                  <Link href={`/learn/${subject.slug}?lesson=${lesson.id}`} className="curriculum-title">
                    {lesson.title}
                  </Link>
                  {lesson.isFreePreview ? <span className="curriculum-preview-tag">Free preview</span> : null}
                  <span className="curriculum-dur">{lesson.duration}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      )}
    </div>
  );
}
