'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CheckCircle2, FileText, Lock, MessageSquare, PlayCircle } from 'lucide-react';
import { CourseChatPanel } from '@/components/ui/CourseChatPanel';
import { adreLessons, sampleQuizQuestions } from '@/content/adre-lessons';
import type { Subject } from '@/content/site';
import { authApi, subscriptionApi, type SubscriptionRecord } from '@/lib/api';
import { appendCourseMessage, createCourseMessage, deleteCourseMessage, editCourseMessage, getCourseMessengerStorageKey, loadCourseMessages, type CourseMessage } from '@/lib/course-messenger';

const TOOL_TABS = ['notes', 'quiz', 'messenger'] as const;
type ToolTab = (typeof TOOL_TABS)[number];

export function CoursePlayer({ subject, initialLessonId }: { subject: Subject; initialLessonId?: string }) {
  const lessons = subject.slug === 'adre'
    ? adreLessons
    : subject.modules.map((title, idx) => ({
        id: `${subject.slug}-${idx + 1}`,
        number: idx + 1,
        title,
        duration: 'Video lesson',
        isFreePreview: idx === 0
      }));

  const resolvedInitialId = initialLessonId && lessons.some((l) => l.id === initialLessonId)
    ? initialLessonId
    : (lessons[0]?.id ?? '');

  const [activeId, setActiveId] = useState(resolvedInitialId);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [toolTab, setToolTab] = useState<ToolTab>('notes');
  const [subChecked, setSubChecked] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const toolTabRefs = useRef<Record<ToolTab, HTMLButtonElement | null>>({
    notes: null,
    quiz: null,
    messenger: null
  });

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  // Per-course Student <-> Admin Messenger state
  const [msgInput, setMsgInput] = useState('');
  const [msgError, setMsgError] = useState('');
  const [messages, setMessages] = useState<CourseMessage[]>([]);
  const [studentName, setStudentName] = useState('You');

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled && res.user?.fullName) {
          setStudentName(res.user.fullName);
        }
      })
      .catch(() => {
        // visitor or not signed in
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    subscriptionApi
      .status()
      .then((res) => {
        if (cancelled) return;
        const match = res.subscriptions.find((s) => s.courseSlug === subject.slug) ?? null;
        setSubscription(match);
      })
      .catch(() => {
        if (!cancelled) setSubscription(null);
      })
      .finally(() => {
        if (!cancelled) setSubChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [subject.slug]);

  useEffect(() => {
    const progressKey = `mws-progress-${subject.slug}`;
    const messengerKey = getCourseMessengerStorageKey(subject.slug);

    const syncFromStorage = () => {
      try {
        const raw = localStorage.getItem(progressKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setCompletedIds(parsed as string[]);
        } else {
          setCompletedIds([]);
        }
      } catch {
        // ignore storage errors
      }
      setMessages(loadCourseMessages(subject.slug, subject.name));
    };

    const id = window.setTimeout(syncFromStorage, 0);
    const onStorage = (e: StorageEvent) => {
      if (e.key === progressKey || e.key === messengerKey || e.key === null) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('storage', onStorage);
    };
  }, [subject.slug, subject.name]);

  const activeLesson = lessons.find((l) => l.id === activeId) ?? lessons[0];
  const hasActiveSubscription = Boolean(subscription?.active);
  const canWatchLesson = Boolean(activeLesson?.isFreePreview || hasActiveSubscription);
  const progressPct = Math.round((completedIds.length / Math.max(1, lessons.length)) * 100);

  function toggleComplete(id: string) {
    const progressKey = `mws-progress-${subject.slug}`;
    let base = completedIds;
    try {
      const raw = localStorage.getItem(progressKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) base = parsed as string[];
      }
    } catch {
      // fall back to current state
    }

    const next = base.includes(id)
      ? base.filter((x) => x !== id)
      : [...base, id];
    setCompletedIds(next);
    try {
      localStorage.setItem(progressKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  const scoreCount = sampleQuizQuestions.filter((q) => answers[q.id] === q.correctIndex).length;

  async function sendStudentMessage() {
    const text = msgInput.trim();
    if (!text) return;

    const nextMsg = createCourseMessage('student', studentName, text, activeLesson?.title);
    const result = appendCourseMessage(subject.slug, subject.name, nextMsg);
    if (!result.ok) {
      setMsgError('Unable to save message to browser storage. Please try again.');
      throw new Error('Storage write failed');
    }
    setMsgError('');
    setMsgInput('');
    setMessages(result.messages);
  }

  function handleEditStudentMessage(id: string, nextText: string) {
    const result = editCourseMessage(subject.slug, subject.name, id, nextText);
    if (!result.ok) {
      setMsgError('Unable to update message in browser storage.');
      return;
    }
    setMsgError('');
    setMessages(result.messages);
  }

  function handleDeleteStudentMessage(id: string) {
    const result = deleteCourseMessage(subject.slug, subject.name, id);
    if (!result.ok) {
      setMsgError('Unable to delete message from browser storage.');
      return;
    }
    setMsgError('');
    setMessages(result.messages);
  }

  function handleToolTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: ToolTab) {
    const idx = TOOL_TABS.indexOf(current);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TOOL_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TOOL_TABS.length) % TOOL_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TOOL_TABS.length - 1;
    else return;

    e.preventDefault();
    const nextTab = TOOL_TABS[nextIdx];
    setToolTab(nextTab);
    toolTabRefs.current[nextTab]?.focus();
  }

  return (
    <div className="learn-shell">
      <div className="learn-topbar">
        <div>
          <Link href={`/courses/${subject.slug}`} className="detail-back">
            Back to {subject.name}
          </Link>
          <h1>{subject.name} — Course Player</h1>
        </div>
        <div className="learn-progress-pill num">
          <span>
            {completedIds.length} / {lessons.length} completed ({progressPct}%)
            {subscription?.active
              ? ` · Expires in ${subscription.daysRemaining} ${subscription.daysRemaining === 1 ? 'day' : 'days'}`
              : ''}
          </span>
          <div className="learn-progress-track">
            <div className="learn-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      <div className="learn-grid">
        <div className="learn-stage">
          <div className="learn-video-frame">
            <div className="learn-video-overlay">
              {subChecked && !canWatchLesson ? (
                <>
                  <Lock size={44} aria-hidden="true" />
                  <strong>{activeLesson?.title}</strong>
                  <span>
                    {subscription
                      ? `Your 30-day access has expired. Renew for ₹${subject.price} to unlock all ${lessons.length} lessons.`
                      : `Enroll in ${subject.name} (₹${subject.price}) to unlock all ${lessons.length} lessons, PDF notes & doubt messenger.`}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem', justifyContent: 'center' }}>
                    <Link href={`/courses/${subject.slug}`} className="button button-red">
                      {subscription ? `Renew for ₹${subject.price}` : `Enroll Now — ₹${subject.price}`}
                    </Link>
                    <Link href={`/login?returnTo=${encodeURIComponent(`/learn/${subject.slug}`)}`} className="button button-outline">
                      Student Login
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <PlayCircle size={48} />
                  <strong>{activeLesson?.title}</strong>
                  <span>
                    {activeLesson?.isFreePreview
                      ? 'Free preview player frame (ready for YouTube / Bunny Stream embed)'
                      : 'Lesson player frame (ready for signed Bunny Stream token)'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="learn-lesson-bar">
            <div>
              <span className="num">Lesson {activeLesson?.number} · {activeLesson?.duration}</span>
              <h2>{activeLesson?.title}</h2>
            </div>
            {activeLesson ? (
              <button
                type="button"
                className={`button ${completedIds.includes(activeLesson.id) ? 'button-red' : 'button-outline'}`}
                onClick={() => toggleComplete(activeLesson.id)}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{completedIds.includes(activeLesson.id) ? 'Completed' : 'Mark complete'}</span>
              </button>
            ) : null}
          </div>

          <div className="learn-tools">
            <div className="detail-tab-bar" role="tablist" aria-label="Lesson tools">
              <button
                ref={(el) => { toolTabRefs.current.notes = el; }}
                id="learn-tab-notes"
                type="button"
                role="tab"
                aria-selected={toolTab === 'notes'}
                aria-controls="learn-panel-notes"
                tabIndex={toolTab === 'notes' ? 0 : -1}
                className={toolTab === 'notes' ? 'is-active' : ''}
                onClick={() => setToolTab('notes')}
                onKeyDown={(e) => handleToolTabKeyDown(e, 'notes')}
              >
                <FileText size={15} aria-hidden="true" /> Notes PDF
              </button>
              <button
                ref={(el) => { toolTabRefs.current.quiz = el; }}
                id="learn-tab-quiz"
                type="button"
                role="tab"
                aria-selected={toolTab === 'quiz'}
                aria-controls="learn-panel-quiz"
                tabIndex={toolTab === 'quiz' ? 0 : -1}
                className={toolTab === 'quiz' ? 'is-active' : ''}
                onClick={() => setToolTab('quiz')}
                onKeyDown={(e) => handleToolTabKeyDown(e, 'quiz')}
              >
                <CheckCircle2 size={15} aria-hidden="true" /> Practice Quiz
              </button>
              <button
                ref={(el) => { toolTabRefs.current.messenger = el; }}
                id="learn-tab-messenger"
                type="button"
                role="tab"
                aria-selected={toolTab === 'messenger'}
                aria-controls="learn-panel-messenger"
                tabIndex={toolTab === 'messenger' ? 0 : -1}
                className={toolTab === 'messenger' ? 'is-active' : ''}
                onClick={() => setToolTab('messenger')}
                onKeyDown={(e) => handleToolTabKeyDown(e, 'messenger')}
              >
                <MessageSquare size={15} aria-hidden="true" /> Course Messenger
              </button>
            </div>

            {toolTab === 'notes' ? (
              <div
                id="learn-panel-notes"
                role="tabpanel"
                aria-labelledby="learn-tab-notes"
                tabIndex={0}
                className="learn-tool-card"
              >
                <h3>Lesson Notes &amp; Practice Sheet</h3>
                <p>PDF notes and topic-wise practice worksheets for {activeLesson?.title}. Connect signed Storage URLs here when backend is added.</p>
              </div>
            ) : null}

            {toolTab === 'quiz' ? (
              <div
                id="learn-panel-quiz"
                role="tabpanel"
                aria-labelledby="learn-tab-quiz"
                className="learn-tool-card"
              >
                <h3>Quick Concept Check</h3>
                <div className="quiz-stack">
                  {sampleQuizQuestions.map((q, qi) => (
                    <div key={q.id} className="quiz-q">
                      <p><strong>{qi + 1}. {q.prompt}</strong></p>
                      <div className="quiz-opts">
                        {q.options.map((opt, oi) => {
                          const picked = answers[q.id] === oi;
                          return (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={picked}
                              className={`quiz-opt${picked ? ' is-picked' : ''}${submitted && oi === q.correctIndex ? ' is-correct' : ''}`}
                              onClick={() => !submitted && setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {submitted ? <p className="quiz-exp">{q.explanation}</p> : null}
                    </div>
                  ))}
                </div>
                <div className="quiz-footer">
                  {submitted ? (
                    <>
                      <strong className="num">Score: {scoreCount} / {sampleQuizQuestions.length}</strong>
                      <button type="button" className="button button-outline" onClick={() => { setAnswers({}); setSubmitted(false); }}>
                        Retake Quiz
                      </button>
                    </>
                  ) : (
                    <button type="button" className="button button-red" onClick={() => setSubmitted(true)}>
                      Submit Answers
                    </button>
                  )}
                </div>
              </div>
            ) : null}

            {toolTab === 'messenger' ? (
              <div
                id="learn-panel-messenger"
                role="tabpanel"
                aria-labelledby="learn-tab-messenger"
              >
                <CourseChatPanel
                  title={`${subject.name} Messenger`}
                  messages={messages}
                  viewerRole="student"
                  inputValue={msgInput}
                  onInputChange={setMsgInput}
                  onSend={sendStudentMessage}
                  onEditMessage={handleEditStudentMessage}
                  onDeleteMessage={handleDeleteStudentMessage}
                  placeholder={`Message Swapnil Sir about ${subject.name}...`}
                  sendLabel="Send"
                  error={msgError}
                />
              </div>
            ) : null}
          </div>
        </div>

        <aside className="learn-sidebar" aria-label="Course lessons">
          <div className="learn-sidebar-head">
            <strong>Course Curriculum</strong>
            <span className="num">{lessons.length} lessons</span>
          </div>
          <ol className="learn-lesson-list">
            {lessons.map((lesson) => {
              const isCurrent = lesson.id === activeLesson?.id;
              const isDone = completedIds.includes(lesson.id);
              return (
                <li key={lesson.id}>
                  <button
                    type="button"
                    className={`learn-lesson-btn${isCurrent ? ' is-current' : ''}${isDone ? ' is-done' : ''}`}
                    onClick={() => setActiveId(lesson.id)}
                  >
                    <span className="num">{lesson.number}</span>
                    <span className="learn-lesson-title">{lesson.title}</span>
                    <span className="learn-lesson-dur">
                      {!hasActiveSubscription && !lesson.isFreePreview ? 'Locked' : lesson.duration}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}
