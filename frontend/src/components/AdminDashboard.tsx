'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, BarChart3, Bell, BookOpen, Home, MessageSquare, Search, Send, Settings, Users } from 'lucide-react';
import { subjects } from '@/content/site';
import { appendCourseMessage, createCourseMessage, loadCourseMessages, type CourseMessage } from '@/lib/course-messenger';

type AdminTab = 'overview' | 'courses' | 'messages' | 'students';

const barData = [
  { month: 'Jan', h: 56, active: false },
  { month: 'Feb', h: 36, active: false },
  { month: 'Mar', h: 66, active: false },
  { month: 'Apr', h: 48, active: false },
  { month: 'May', h: 86, active: true },
  { month: 'Jun', h: 58, active: false }
];

const dots = Array.from({ length: 35 }, (_, i) => i >= 24);

export function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [query, setQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState(subjects[0]?.slug ?? 'adre');
  const [loadedThread, setLoadedThread] = useState<{ slug: string; list: CourseMessage[] } | null>(null);
  const [countsBySlug, setCountsBySlug] = useState<Record<string, number>>({});
  const [draftsBySlug, setDraftsBySlug] = useState<Record<string, string>>({});
  const [replyError, setReplyError] = useState('');

  const selectedCourse = subjects.find((s) => s.slug === selectedSlug) ?? subjects[0];
  const replyText = selectedCourse ? (draftsBySlug[selectedCourse.slug] ?? '') : '';
  const isThreadReady = Boolean(selectedCourse && loadedThread?.slug === selectedCourse.slug);
  const visibleMessages = isThreadReady && loadedThread ? loadedThread.list : [];

  useEffect(() => {
    if (!selectedCourse) return;
    let cancelled = false;
    const id = window.setTimeout(() => {
      if (cancelled) return;
      const nextCounts: Record<string, number> = {};
      for (const s of subjects) {
        nextCounts[s.slug] = loadCourseMessages(s.slug, s.name).length;
      }
      setCountsBySlug(nextCounts);
      const list = loadCourseMessages(selectedCourse.slug, selectedCourse.name);
      setLoadedThread({ slug: selectedCourse.slug, list });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [selectedCourse, tab]);

  function handleAdminReply(e: FormEvent) {
    e.preventDefault();
    const targetSlug = selectedCourse?.slug;
    if (!targetSlug || !selectedCourse || !isThreadReady) return;
    const text = (draftsBySlug[targetSlug] ?? '').trim();
    if (!text) return;

    const reply = createCourseMessage('admin', 'Swapnil Boruah', text);
    const result = appendCourseMessage(targetSlug, selectedCourse.name, reply);
    if (!result.ok) {
      setReplyError('Unable to save reply to browser storage. Please try again.');
      return;
    }
    setReplyError('');
    setDraftsBySlug((prev) => ({ ...prev, [targetSlug]: '' }));
    setLoadedThread({ slug: targetSlug, list: result.messages });
    setCountsBySlug((prev) => ({ ...prev, [targetSlug]: result.messages.length }));
  }

  const filteredSubjects = subjects.filter((s) =>
    s.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="adm-shell">
      <aside className="adm-rail" aria-label="Admin sections">
        <button type="button" className={tab === 'overview' ? 'is-active' : ''} onClick={() => setTab('overview')} aria-label="Overview">
          <Home size={18} />
        </button>
        <button type="button" className={tab === 'courses' ? 'is-active' : ''} onClick={() => setTab('courses')} aria-label="Courses">
          <BookOpen size={18} />
        </button>
        <button type="button" className={tab === 'messages' ? 'is-active' : ''} onClick={() => setTab('messages')} aria-label="Course Messenger">
          <MessageSquare size={18} />
        </button>
        <button type="button" onClick={() => setTab('overview')} aria-label="Analytics">
          <BarChart3 size={18} />
        </button>
        <button type="button" className={tab === 'students' ? 'is-active' : ''} onClick={() => setTab('students')} aria-label="Students">
          <Users size={18} />
        </button>
        <Link href="/courses" className="adm-rail-link" aria-label="Public site">
          <Settings size={18} />
        </Link>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div>
            <h1>Dashboard</h1>
            <span className="adm-preview-badge">Frontend UI Preview</span>
          </div>
          <div className="adm-top-actions">
            <label className="adm-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search courses..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button type="button" className="adm-bell" onClick={() => setTab('messages')} aria-label="Open course messages">
              <Bell size={16} />
            </button>
            <Image src="/images/swapnil-portrait.jpeg" alt="Swapnil Boruah" width={36} height={36} className="adm-avatar" />
          </div>
        </header>

        {tab === 'overview' ? (
          <>
            <div className="adm-top-grid">
              <div className="adm-card">
                <span className="adm-card-label">Enrollments</span>
                <div className="adm-kpi-inline num">
                  <strong>84</strong>
                  <span>/ ADRE Maths Course</span>
                </div>
                <div className="adm-bars" aria-hidden="true">
                  {barData.map((b) => (
                    <div key={b.month} className="adm-bar-col">
                      <div className={`adm-bar${b.active ? ' is-accent' : ''}`} style={{ height: `${b.h}%` }} />
                      <span>{b.month}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="adm-card adm-dot-card">
                <div>
                  <span className="adm-card-label">Course Completion</span>
                  <div className="adm-dot-kpi num">
                    <strong>73%</strong>
                    <span>Sample UI metric</span>
                  </div>
                </div>
                <div className="adm-dots" aria-hidden="true">
                  {dots.map((isRed, idx) => (
                    <span key={idx} className={`adm-dot${isRed ? ' is-accent' : ''}`} />
                  ))}
                </div>
              </div>

              <div className="adm-kpi-stack">
                <Link href="/courses/adre" className="adm-pill-card is-dark">
                  <div>
                    <span className="adm-card-label">Active Lectures</span>
                    <strong className="num">52</strong>
                    <small>ADRE Basic Maths</small>
                  </div>
                  <span className="adm-circle-btn" aria-hidden="true"><ArrowUpRight size={16} /></span>
                </Link>
                <Link href="/courses" className="adm-pill-card is-light">
                  <div>
                    <span className="adm-card-label">Published Courses</span>
                    <strong className="num">{subjects.length}</strong>
                    <small>₹499 INR</small>
                  </div>
                  <span className="adm-circle-btn" aria-hidden="true"><ArrowUpRight size={16} /></span>
                </Link>
              </div>
            </div>

            <div className="adm-bottom-grid">
              <div className="adm-alert-card">
                <div>
                  <strong>Course Messenger</strong>
                  <p>View student doubts by course and reply directly from the Messages tab.</p>
                </div>
                <button type="button" onClick={() => setTab('messages')} className="adm-alert-btn">
                  <span>Open Messenger</span>
                  <ArrowUpRight size={15} />
                </button>
              </div>

              <div className="adm-col">
                <h2>Courses</h2>
                {filteredSubjects.map((s) => (
                  <Link key={s.slug} href={`/courses/${s.slug}`} className="adm-item-card">
                    <span className="adm-tag is-dark">{s.isLive ? 'Live' : 'Active'}</span>
                    <strong>{s.name}</strong>
                    <p>{s.detail}</p>
                    <small className="num">₹{s.price} · {s.views} views</small>
                  </Link>
                ))}
              </div>

              <div className="adm-col">
                <h2>Curriculum</h2>
                <Link href="/learn/adre" className="adm-item-card is-accent-dark">
                  <span className="adm-tag is-light">52 Classes</span>
                  <strong>ADRE Basic Mathematics Class</strong>
                  <p>Classes 1–52 including Number System, Algebra, Geometry &amp; PYQ Solving.</p>
                  <small>Open player preview</small>
                </Link>
              </div>

              <div className="adm-col">
                <h2>Quick Links</h2>
                <Link href="/login" className="adm-item-card">
                  <span className="adm-tag is-red">Portal</span>
                  <strong>Student Login UI</strong>
                  <p>Preview student workspace &amp; course access.</p>
                </Link>
              </div>
            </div>
          </>
        ) : null}

        {tab === 'courses' ? (
          <div className="adm-list-grid">
            {filteredSubjects.map((s) => (
              <Link key={s.slug} href={`/courses/${s.slug}`} className="adm-item-card">
                <span className="adm-tag is-red">{s.tag}</span>
                <strong>{s.name}</strong>
                <p>{s.detail}</p>
                <small className="num">₹{s.price} (was ₹{s.originalPrice})</small>
              </Link>
            ))}
          </div>
        ) : null}

        {tab === 'messages' ? (
          <div className="adm-msg-grid">
            <div className="adm-msg-channels">
              <span className="adm-card-label">Course Channels</span>
              {subjects.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  className={`adm-channel-btn${selectedSlug === s.slug ? ' is-active' : ''}`}
                  onClick={() => {
                    if (s.slug !== selectedSlug) {
                      setLoadedThread(null);
                      setReplyError('');
                      setSelectedSlug(s.slug);
                    }
                  }}
                >
                  <strong>{s.name}</strong>
                  <span>{countsBySlug[s.slug] ?? 0} messages</span>
                </button>
              ))}
            </div>

            <div className="adm-card">
              <div className="msg-head">
                <h2>{selectedCourse?.name} — Student Messages</h2>
                <span>Replies sync to Student Course Messenger</span>
              </div>
              <div className="chat-log">
                {!isThreadReady ? (
                  <p className="adm-empty-copy">Loading messages...</p>
                ) : (
                  visibleMessages.map((m) => (
                    <div key={m.id} className={`chat-bubble ${m.sender === 'admin' ? 'user' : 'assistant'}`}>
                      <small className="chat-meta">{m.senderName} · {m.sentAt}</small>
                      <div>{m.text}</div>
                    </div>
                  ))
                )}
              </div>
              {replyError ? <p className="portal-error" role="alert">{replyError}</p> : null}
              <form className="chat-form" onSubmit={handleAdminReply}>
                <input
                  type="text"
                  placeholder={`Reply as Swapnil Boruah in ${selectedCourse?.name}...`}
                  value={replyText}
                  onChange={(e) => {
                    if (!selectedCourse) return;
                    const val = e.target.value;
                    setDraftsBySlug((prev) => ({ ...prev, [selectedCourse.slug]: val }));
                  }}
                  disabled={!isThreadReady}
                />
                <button type="submit" className="button button-red" aria-label="Send reply" disabled={!isThreadReady}>
                  <Send size={15} />
                </button>
              </form>
            </div>
          </div>
        ) : null}

        {tab === 'students' ? (
          <div className="adm-card">
            <span className="adm-card-label">Students Overview (UI Preview)</span>
            <p className="adm-empty-copy">
              Live student roster, enrollment statuses, and progress tracking will populate here once connected to Supabase Postgres.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
