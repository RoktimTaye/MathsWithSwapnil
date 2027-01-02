'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CheckCircle2, FileText, Lock, PlayCircle } from 'lucide-react';
import { FloatingDoubtWidget } from '@/components/ui/FloatingDoubtWidget';
import { adreLessons } from '@/content/adre-lessons';
import type { Subject } from '@/content/site';
import { ApiError, authApi, coursesApi, messagesApi, notesApi, subscriptionApi, type BackendLesson, type CourseNoteItem, type SubscriptionRecord } from '@/lib/api';
import { type CourseMessage } from '@/lib/course-messenger';

const TOOL_TABS = ['video', 'notes', 'quiz'] as const;
type ToolTab = (typeof TOOL_TABS)[number];

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&minus;/gi, '−')
    .replace(/&times;/gi, '×')
    .replace(/&divide;/gi, '÷')
    .replace(/&plusmn;/gi, '±')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (match, code) => {
      const cp = Number(code);
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    })
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    });
}

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com'
]);

const ALLOWED_VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);

const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_ID_RE = /^\d{5,15}$/;

type LessonMedia = { kind: 'iframe' | 'video'; src: string };

function resolveLessonVideo(
  provider: string | null | undefined,
  ref: string | null | undefined
): LessonMedia | null {
  if (!ref) return null;
  const trimmed = ref.trim();
  if ((provider === 'youtube' || !provider) && YT_ID_RE.test(trimmed)) {
    return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${trimmed}` };
  }
  if (provider === 'vimeo' && VIMEO_ID_RE.test(trimmed)) {
    return { kind: 'iframe', src: `https://player.vimeo.com/video/${trimmed}` };
  }

  let candidateUrl = trimmed;
  if (provider === 'embed' && trimmed.startsWith('<')) {
    const srcMatch = /\bsrc=["'](https:\/\/[^"']+)["']/i.exec(trimmed);
    if (!srcMatch?.[1]) return null;
    candidateUrl = srcMatch[1];
  }

  try {
    const u = new URL(candidateUrl);
    if (u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();

    if (ALLOWED_YT_HOSTS.has(host)) {
      let videoId = u.searchParams.get('v');
      if (!videoId && host === 'youtu.be') {
        videoId = u.pathname.split('/').filter(Boolean)[0] ?? null;
      }
      if (!videoId && u.pathname.includes('/live/')) {
        videoId = u.pathname.split('/live/')[1]?.split('/')[0] ?? null;
      }
      if (!videoId && u.pathname.includes('/embed/')) {
        videoId = u.pathname.split('/embed/')[1]?.split('/')[0] ?? null;
      }
      if (videoId && YT_ID_RE.test(videoId)) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${videoId}` };
      }
    }

    if (ALLOWED_VIMEO_HOSTS.has(host)) {
      const segments = u.pathname.split('/').filter(Boolean);
      const videoIdx = segments.indexOf('video');
      const id = videoIdx >= 0 ? (segments[videoIdx + 1] ?? '') : (segments[0] ?? '');
      const pathHash = videoIdx < 0 && segments[1] && /^[a-f0-9]+$/i.test(segments[1]) ? segments[1] : null;
      const hash = u.searchParams.get('h') || pathHash;
      if (VIMEO_ID_RE.test(id)) {
        return {
          kind: 'iframe',
          src: hash
            ? `https://player.vimeo.com/video/${id}?h=${encodeURIComponent(hash)}`
            : `https://player.vimeo.com/video/${id}`
        };
      }
    }

    if (host === 'iframe.mediadelivery.net') {
      return { kind: 'iframe', src: u.toString() };
    }

    if (provider === 'mp4' || (provider === 'external' && /\.mp4($|\?)/i.test(u.pathname))) {
      return { kind: 'video', src: u.toString() };
    }
  } catch {
    return null;
  }
  return null;
}

const ALLOWED_LESSON_TAGS = new Set([
  'a', 'b', 'blockquote', 'br', 'code', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'hr', 'i', 'img', 'li', 'ol', 'p', 'pre', 's', 'span', 'strong', 'table', 'tbody',
  'td', 'th', 'thead', 'tr', 'u', 'ul'
]);

const ALLOWED_LESSON_ATTRS = new Set([
  'alt', 'colspan', 'href', 'rel', 'rowspan', 'src', 'target', 'title'
]);

function isSafeUrl(raw: string, allowMailto: boolean): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (val.startsWith('/') || val.startsWith('#')) return true;
  try {
    const parsed = new URL(val, 'https://example.invalid');
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return true;
    if (allowMailto && parsed.protocol === 'mailto:') return true;
    return false;
  } catch {
    return false;
  }
}

function sanitizeLessonHtml(html: string): string {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return '';
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tag = el.tagName.toLowerCase();
        if (!ALLOWED_LESSON_TAGS.has(tag)) {
          if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object' || tag === 'embed' || tag === 'svg' || tag === 'math') {
            el.remove();
            continue;
          }
          const frag = doc.createDocumentFragment();
          while (el.firstChild) frag.appendChild(el.firstChild);
          walk(frag);
          el.replaceWith(frag);
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (!ALLOWED_LESSON_ATTRS.has(name)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'href' && !isSafeUrl(attr.value, true)) {
            el.removeAttribute(attr.name);
          } else if (name === 'src' && !isSafeUrl(attr.value, false)) {
            el.removeAttribute(attr.name);
          }
        }
        if (tag === 'a' && el.getAttribute('target') === '_blank') {
          el.setAttribute('rel', 'noopener noreferrer');
        }
        walk(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

export function CoursePlayer({
  subject,
  initialLessonId,
  backendLessons
}: {
  subject: Subject;
  initialLessonId?: string;
  backendLessons?: BackendLesson[];
}) {
  const lessons =
    Array.isArray(backendLessons)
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

  const resolvedInitialId = initialLessonId && lessons.some((l) => l.id === initialLessonId)
    ? initialLessonId
    : (lessons[0]?.id ?? '');

  const [activeId, setActiveId] = useState(resolvedInitialId);
  const [activeLessonDetail, setActiveLessonDetail] = useState<BackendLesson | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const [lessonRetryKey, setLessonRetryKey] = useState(0);
  const [activeQuizDetail, setActiveQuizDetail] = useState<BackendLesson | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [quizRetryKey, setQuizRetryKey] = useState(0);
  const [selectedQuizId, setSelectedQuizId] = useState<string>(() => {
    const firstQuiz = backendLessons?.find((l) => l.postType === 'stm-quizzes');
    return firstQuiz?.id ?? '';
  });
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [toolTab, setToolTab] = useState<ToolTab>('video');
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadAdminCount, setUnreadAdminCount] = useState(0);
  const chatOpenRef = useRef(chatOpen);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);
  const [subChecked, setSubChecked] = useState(false);
  const [subError, setSubError] = useState(false);
  const [subRetryKey, setSubRetryKey] = useState(0);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [courseNotes, setCourseNotes] = useState<CourseNoteItem[]>([]);
  const [notesError, setNotesError] = useState(false);
  const [notesRetryKey, setNotesRetryKey] = useState(0);
  const toolTabRefs = useRef<Record<ToolTab, HTMLButtonElement | null>>({
    video: null,
    notes: null,
    quiz: null
  });

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [quizView, setQuizView] = useState<'quiz' | 'score'>('quiz');

  // Per-course Student <-> Admin Messenger state
  const [msgInput, setMsgInput] = useState('');
  const [msgError, setMsgError] = useState('');
  const [messages, setMessages] = useState<CourseMessage[]>([]);
  const msgVersionRef = useRef(0);
  const latestMsgFetchSeqRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .catch(() => {});
    return () => {
      cancelled = true;
      void cancelled;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setNotesError(false);
    });
    notesApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const matched = (res.notes ?? []).filter(
          (n) => n.courseSlug.toLowerCase() === subject.slug.toLowerCase()
        );
        setCourseNotes(matched);
        setNotesError(false);
      })
      .catch(() => {
        if (!cancelled) {
          setCourseNotes([]);
          setNotesError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [subject.slug, subRetryKey, notesRetryKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setSubError(false);
      setSubChecked(false);
    });
    subscriptionApi
      .status()
      .then((res) => {
        if (cancelled) return;
        const match = res.subscriptions.find((s) => s.courseSlug === subject.slug) ?? null;
        setSubscription(match);
        setSubError(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setSubscription(null);
          if (err instanceof ApiError && err.status === 401) {
            setSubError(false);
          } else {
            setSubError(true);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setSubChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [subject.slug, subRetryKey]);

  useEffect(() => {
    let cancelled = false;
    if (!subscription?.active) {
      Promise.resolve().then(() => {
        if (!cancelled) setMessages([]);
      });
      return () => {
        cancelled = true;
      };
    }

    const fetchMessages = () => {
      const startVersion = msgVersionRef.current;
      const reqSeq = ++latestMsgFetchSeqRef.current;
      messagesApi
        .list(subject.slug)
        .then((res) => {
          if (
            cancelled ||
            reqSeq !== latestMsgFetchSeqRef.current ||
            startVersion !== msgVersionRef.current
          ) {
            return;
          }
          setMessages((prev) => {
            const prevMap = new Map(prev.map((p) => [p.id, p]));
            const nextList: CourseMessage[] = (res.messages ?? []).map((m) => ({
              id: m.id,
              sender: m.sender,
              senderName: m.senderName,
              lessonTitle: m.lessonTitle,
              text: m.text,
              sentAt: new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              edited: Boolean((m as { edited?: boolean }).edited ?? prevMap.get(m.id)?.edited)
            }));
            return nextList;
          });
          setMsgError('');

          const adminMsgs = (res.messages ?? []).filter((m) => m.sender === 'admin');
          const seenKey = `mws-seen-admin-${subject.slug}`;
          try {
            if (chatOpenRef.current) {
              const latestId = adminMsgs.at(-1)?.id ?? '';
              if (latestId) localStorage.setItem(seenKey, latestId);
              setUnreadAdminCount(0);
            } else if (adminMsgs.length > 0) {
              const lastSeenId = localStorage.getItem(seenKey) || '';
              if (!lastSeenId) {
                // First visit: establish baseline so historical replies don't trigger a false alert
                localStorage.setItem(seenKey, adminMsgs[adminMsgs.length - 1].id);
                setUnreadAdminCount(0);
              } else {
                const seenIdx = adminMsgs.findIndex((m) => m.id === lastSeenId);
                const unread = seenIdx === -1 ? adminMsgs.length : adminMsgs.length - 1 - seenIdx;
                setUnreadAdminCount(Math.max(0, unread));
              }
            } else {
              setUnreadAdminCount(0);
            }
          } catch {
            // ignore storage errors
          }
        })
        .catch(() => {
          if (!cancelled && reqSeq === latestMsgFetchSeqRef.current) {
            setMsgError('Unable to load course messages right now.');
          }
        });
    };

    fetchMessages();

    const timer = window.setInterval(fetchMessages, chatOpen ? 8000 : 12000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [subject.slug, subscription?.active, chatOpen]);

  useEffect(() => {
    const progressKey = `mws-progress-${subject.slug}`;
    const id = window.setTimeout(() => {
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
    }, 0);
    return () => window.clearTimeout(id);
  }, [subject.slug]);

  const activeLesson = lessons.find((l) => l.id === activeId) ?? lessons[0];
  const courseQuizzes = (backendLessons ?? []).filter((l) => l.postType === 'stm-quizzes');
  const activeQuizMeta =
    courseQuizzes.find((q) => q.id === selectedQuizId) ?? courseQuizzes[0] ?? null;
  const hasActiveSubscription = Boolean(subscription?.active);
  const canWatchLesson = Boolean(activeLesson?.isFreePreview || hasActiveSubscription);
  const completedSet = new Set(completedIds);
  const completedCount = lessons.reduce((acc, l) => acc + (completedSet.has(l.id) ? 1 : 0), 0);
  const progressPct = Math.round((completedCount / Math.max(1, lessons.length)) * 100);

  useEffect(() => {
    let cancelled = false;
    if (!canWatchLesson || !activeLesson?.id || !backendLessons?.length) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setActiveLessonDetail(null);
        setLessonError('');
        setLessonLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }
    const meta = backendLessons.find((l) => l.id === activeLesson.id);
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (meta?.postType === 'stm-quizzes') {
        setSelectedQuizId((prev) => {
          if (prev !== meta.id) {
            setAnswers({});
            setSubmitted(false);
            setQuizView('quiz');
          }
          return meta.id;
        });
        setToolTab('quiz');
      }
      setActiveLessonDetail(null);
      setLessonError('');
      setLessonLoading(true);
    });
    coursesApi
      .getLesson(subject.slug, activeLesson.id)
      .then((res) => {
        if (!cancelled) {
          setActiveLessonDetail(res.lesson);
          setLessonError('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActiveLessonDetail(null);
          setLessonError('Unable to load lesson content right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setLessonLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canWatchLesson, activeLesson?.id, subject.slug, backendLessons, lessonRetryKey]);

  const canAccessActiveQuiz = Boolean(hasActiveSubscription || activeQuizMeta?.isFreePreview);

  useEffect(() => {
    let cancelled = false;
    if (!canAccessActiveQuiz || !activeQuizMeta?.id) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setActiveQuizDetail(null);
        setQuizError('');
        setQuizLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }
    Promise.resolve().then(() => {
      if (cancelled) return;
      setActiveQuizDetail(null);
      setQuizError('');
      setQuizLoading(true);
    });
    coursesApi
      .getLesson(subject.slug, activeQuizMeta.id)
      .then((res) => {
        if (!cancelled) {
          setActiveQuizDetail(res.lesson);
          setQuizError('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActiveQuizDetail(null);
          setQuizError('Unable to load quiz questions right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setQuizLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canAccessActiveQuiz, activeQuizMeta?.id, subject.slug, quizRetryKey]);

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

  const quizQuestions =
    activeQuizDetail?.quizQuestions ??
    (activeLessonDetail?.id === activeQuizMeta?.id ? activeLessonDetail?.quizQuestions : undefined) ??
    [];
  const scoreCount = quizQuestions.filter((q) => answers[q.id] === q.correctIndex).length;

  async function sendStudentMessage() {
    const submitted = msgInput;
    const text = submitted.trim();
    if (!text) return;

    setMsgInput('');
    try {
      const res = await messagesApi.send(subject.slug, {
        content: text,
        lessonTitle: activeLesson?.title
      });
      const m = res.message;
      const nextItem: CourseMessage = {
        id: m.id,
        sender: m.sender,
        senderName: m.senderName,
        lessonTitle: m.lessonTitle,
        text: m.text,
        sentAt: new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      msgVersionRef.current += 1;
      setMsgError('');
      setMessages((prev) =>
        prev.some((item) => item.id === m.id)
          ? prev.map((item) => (item.id === m.id ? nextItem : item))
          : [...prev, nextItem]
      );
    } catch (err) {
      setMsgInput((curr) => (curr === '' ? submitted : curr));
      setMsgError(err instanceof ApiError ? err.message : 'Unable to send message right now.');
      throw err;
    }
  }

  async function handleEditStudentMessage(id: string, nextText: string): Promise<boolean> {
    try {
      const res = await messagesApi.edit(subject.slug, id, nextText);
      msgVersionRef.current += 1;
      setMsgError('');
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, text: res.message.text, edited: true } : m))
      );
      return true;
    } catch (err) {
      setMsgError(err instanceof ApiError ? err.message : 'Unable to update message.');
      return false;
    }
  }

  async function handleDeleteStudentMessage(id: string) {
    try {
      await messagesApi.remove(subject.slug, id);
      msgVersionRef.current += 1;
      setMsgError('');
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setMsgError(err instanceof ApiError ? err.message : 'Unable to delete message.');
    }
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
            {completedCount} / {lessons.length} completed ({progressPct}%)
            {subscription?.active
              ? subscription.currentPeriodEnd
                ? ` · Expires ${new Date(subscription.currentPeriodEnd).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
                : ` · Expires in ${subscription.daysRemaining} ${subscription.daysRemaining === 1 ? 'day' : 'days'}`
              : ''}
          </span>
          <div className="learn-progress-track">
            <div className="learn-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      <div className="learn-grid">
        <div className="learn-stage">
          {/* Top workspace strip matching reference video (borderless, green active pill) */}
          <div
            className="mb-5 flex flex-wrap items-center gap-2 border-b border-[var(--color-rule)] pb-3"
            role="tablist"
            aria-label="Course workspace"
          >
            <button
              ref={(el) => { toolTabRefs.current.video = el; }}
              id="learn-tab-video"
              type="button"
              role="tab"
              aria-selected={toolTab === 'video'}
              aria-controls="learn-panel-video"
              tabIndex={toolTab === 'video' ? 0 : -1}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)] ${
                toolTab === 'video'
                  ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                  : 'text-[var(--color-ink)] opacity-75 hover:opacity-100'
              }`}
              onClick={() => setToolTab('video')}
              onKeyDown={(e) => handleToolTabKeyDown(e, 'video')}
            >
              <PlayCircle size={15} aria-hidden="true" /> Video Lesson
            </button>
            <button
              ref={(el) => { toolTabRefs.current.notes = el; }}
              id="learn-tab-notes"
              type="button"
              role="tab"
              aria-selected={toolTab === 'notes'}
              aria-controls="learn-panel-notes"
              tabIndex={toolTab === 'notes' ? 0 : -1}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)] ${
                toolTab === 'notes'
                  ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                  : 'text-[var(--color-ink)] opacity-75 hover:opacity-100'
              }`}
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
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)] ${
                toolTab === 'quiz'
                  ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                  : 'text-[var(--color-ink)] opacity-75 hover:opacity-100'
              }`}
              onClick={() => setToolTab('quiz')}
              onKeyDown={(e) => handleToolTabKeyDown(e, 'quiz')}
            >
              <CheckCircle2 size={15} aria-hidden="true" /> Practice Quiz
            </button>
          </div>

          {toolTab === 'video' ? (
            <div id="learn-panel-video" role="tabpanel" aria-labelledby="learn-tab-video">
              <div className="learn-video-frame">
                <div className="learn-video-overlay">
                  {subChecked && subError && !activeLesson?.isFreePreview ? (
                    <>
                      <Lock size={44} aria-hidden="true" />
                      <strong>Unable to verify enrollment</strong>
                      <span>Check your connection and retry to verify access to this lesson.</span>
                      <button
                        type="button"
                        className="button button-red"
                        onClick={() => setSubRetryKey((k) => k + 1)}
                      >
                        Retry
                      </button>
                    </>
                  ) : subChecked && !subError && !canWatchLesson ? (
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
                        <Link
                          href={`/login?returnTo=${encodeURIComponent(
                            activeLesson?.id
                              ? `/learn/${subject.slug}?lesson=${encodeURIComponent(activeLesson.id)}`
                              : `/learn/${subject.slug}`
                          )}`}
                          className="button button-outline"
                        >
                          Student Login
                        </Link>
                      </div>
                    </>
                  ) : (() => {
                    const media = resolveLessonVideo(activeLessonDetail?.videoProvider, activeLessonDetail?.videoRef);
                    if (media?.kind === 'video') {
                      return (
                        <video
                          src={media.src}
                          controls
                          playsInline
                          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#000' }}
                        />
                      );
                    }
                    if (media?.kind === 'iframe') {
                      return (
                        <iframe
                          src={media.src}
                          title={activeLesson?.title || 'Lesson video'}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                          allowFullScreen
                          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                        />
                      );
                    }
                    if (lessonError) {
                      return (
                        <>
                          <PlayCircle size={48} />
                          <strong>{activeLesson?.title}</strong>
                          <span role="alert" className="text-red-500">
                            {lessonError}
                          </span>
                          <button
                            type="button"
                            className="button button-outline mt-2"
                            onClick={() => setLessonRetryKey((k) => k + 1)}
                          >
                            Retry
                          </button>
                        </>
                      );
                    }
                    return (
                      <>
                        <PlayCircle size={48} />
                        <strong>{activeLesson?.title}</strong>
                        <span>
                          {lessonLoading ? 'Loading video...' : 'No video in this section'}
                        </span>
                      </>
                    );
                  })()}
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
            </div>
          ) : null}

          <div className="learn-tools">

            {toolTab === 'notes' ? (
              <div
                id="learn-panel-notes"
                role="tabpanel"
                aria-labelledby="learn-tab-notes"
                tabIndex={0}
                className="learn-tool-card"
              >
                <h3>Lesson Notes &amp; PDFs</h3>
                {lessonLoading ? (
                  <div className="mt-3 space-y-2.5 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading lesson notes">
                    <div className="h-4 w-48 rounded bg-[var(--color-rule)]" />
                    <div className="h-3 w-full rounded bg-[var(--color-rule)]" />
                    <div className="h-3 w-5/6 rounded bg-[var(--color-rule)]" />
                  </div>
                ) : lessonError ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-red-500" role="alert">{lessonError}</p>
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={() => setLessonRetryKey((k) => k + 1)}
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <>
                    {activeLessonDetail?.files && activeLessonDetail.files.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {activeLessonDetail.files
                          .filter((file) => isSafeUrl(file.url, false))
                          .map((file) => (
                            <li key={file.id}>
                              <a
                                href={file.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-accent)] underline underline-offset-4"
                              >
                                <FileText size={15} aria-hidden="true" />
                                <span>{file.title}</span>
                              </a>
                            </li>
                          ))}
                      </ul>
                    ) : null}
                    {activeLessonDetail?.contentHtml ? (
                      <div
                        className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeLessonHtml(activeLessonDetail.contentHtml)
                        }}
                      />
                    ) : notesError ? (
                      <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                        <span>Unable to load course notes right now.</span>
                        <button
                          type="button"
                          onClick={() => setNotesRetryKey((k) => k + 1)}
                          className="shrink-0 cursor-pointer rounded border border-red-400/40 px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/20"
                        >
                          Retry
                        </button>
                      </div>
                    ) : !activeLessonDetail?.files?.length && courseNotes.length === 0 ? (
                      <p>No notes uploaded for this lesson yet.</p>
                    ) : null}
                    {courseNotes.length > 0 ? (
                      <div className="mt-4 space-y-2 border-t border-[var(--color-rule)] pt-4">
                        <p className="text-xs font-semibold text-[var(--color-ink)]">
                          Course PDFs ({courseNotes.length})
                        </p>
                        <ul className="space-y-2">
                          {courseNotes.map((note) => (
                            <li key={note.id}>
                              <Link
                                href={`/notes/${note.id}`}
                                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-2 text-sm transition-colors hover:border-[var(--color-accent)]"
                              >
                                <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--color-ink)]">
                                  <FileText size={15} className="shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
                                  <span className="truncate">{note.title}</span>
                                </span>
                                <span className="shrink-0 text-xs font-semibold text-[var(--color-accent)]">
                                  {note.pageCount ? `${note.pageCount}p · ` : ''}Read →
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    <div className="mt-4 border-t border-[var(--color-rule)] pt-3">
                      <Link
                        href="/notes"
                        className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4"
                      >
                        <FileText size={14} aria-hidden="true" />
                        <span>Open Protected Course Notes Library →</span>
                      </Link>
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {toolTab === 'quiz' ? (
              <div
                id="learn-panel-quiz"
                role="tabpanel"
                aria-labelledby="learn-tab-quiz"
                className="learn-tool-card"
              >
                {courseQuizzes.length > 1 ? (
                  <div className="mb-4 flex flex-wrap gap-2">
                    {courseQuizzes.map((qz) => (
                      <button
                        key={qz.id}
                        type="button"
                        className={`course-filter-pill${qz.id === activeQuizMeta?.id ? ' is-active' : ''}`}
                        onClick={() => {
                          if (qz.id === selectedQuizId) return;
                          setSelectedQuizId(qz.id);
                          setAnswers({});
                          setSubmitted(false);
                          setQuizView('quiz');
                        }}
                      >
                        {qz.title}
                      </button>
                    ))}
                  </div>
                ) : null}

                {courseQuizzes.length === 0 ? (
                  <>
                    <h3>Course Quiz</h3>
                    <p>No quizzes available for this course yet.</p>
                  </>
                ) : quizLoading ? (
                  <div className="space-y-4 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading quiz">
                    <div className="h-6 w-40 rounded bg-[var(--color-rule)]" />
                    <div className="h-4 w-3/4 rounded bg-[var(--color-rule)]" />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="h-11 rounded-lg bg-[var(--color-rule)]" />
                      <div className="h-11 rounded-lg bg-[var(--color-rule)]" />
                      <div className="h-11 rounded-lg bg-[var(--color-rule)]" />
                      <div className="h-11 rounded-lg bg-[var(--color-rule)]" />
                    </div>
                  </div>
                ) : quizError ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3>{activeQuizMeta?.title ?? 'Course Quiz'}</h3>
                      <p className="text-sm text-red-500" role="alert">{quizError}</p>
                    </div>
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={() => setQuizRetryKey((k) => k + 1)}
                    >
                      Retry
                    </button>
                  </div>
                ) : !subChecked ? (
                  <div className="space-y-3 py-2" aria-busy="true" aria-label="Checking quiz access">
                    <div className="h-5 w-48 animate-pulse rounded bg-[var(--color-rule)]" />
                    <div className="h-11 rounded-lg bg-[var(--color-rule)]" />
                  </div>
                ) : subError && !activeQuizMeta?.isFreePreview ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3>{activeQuizMeta?.title ?? 'Course Quiz'}</h3>
                      <p className="text-sm text-red-500" role="alert">
                        Unable to verify your enrollment right now.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={() => setSubRetryKey((k) => k + 1)}
                    >
                      Retry
                    </button>
                  </div>
                ) : !canAccessActiveQuiz ? (
                  <>
                    <h3>{activeQuizMeta?.title ?? 'Course Quiz'}</h3>
                    <p>Enroll in {subject.name} to unlock this quiz.</p>
                  </>
                ) : quizQuestions.length === 0 ? (
                  <>
                    <h3>{activeQuizMeta?.title ?? 'Course Quiz'}</h3>
                    <p>No questions added to {activeQuizMeta?.title ?? 'this quiz'} yet.</p>
                  </>
                ) : (
                  <div className="space-y-5">
                    {/* Top bar matching reference: Quiz / Score pills on left, Finish Quiz / Retake Quiz on right */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
                      <div className="inline-flex items-center gap-1.5" role="group" aria-label="Quiz view">
                        <button
                          type="button"
                          aria-pressed={quizView === 'quiz'}
                          onClick={() => setQuizView('quiz')}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)] ${
                            quizView === 'quiz'
                              ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                              : 'text-[var(--color-ink)] opacity-75 hover:opacity-100'
                          }`}
                        >
                          Quiz
                        </button>
                        <button
                          type="button"
                          aria-pressed={quizView === 'score'}
                          onClick={() => setQuizView('score')}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)] ${
                            quizView === 'score'
                              ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                              : 'text-[var(--color-ink)] opacity-75 hover:opacity-100'
                          }`}
                        >
                          Score
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-[var(--color-muted)] num">
                          {Object.keys(answers).length} / {quizQuestions.length} answered
                        </span>
                        {submitted ? (
                          <button
                            type="button"
                            className="rounded-lg border border-[var(--color-rule-2)] bg-transparent px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--color-lms-green-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)]"
                            onClick={() => {
                              setAnswers({});
                              setSubmitted(false);
                              setQuizView('quiz');
                            }}
                          >
                            Retake Quiz
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="rounded-lg border border-[var(--color-rule-2)] bg-transparent px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--color-lms-green-border)] hover:bg-[var(--color-lms-green)] hover:text-[var(--color-lms-green-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)]"
                            onClick={() => {
                              setSubmitted(true);
                              setQuizView('score');
                            }}
                          >
                            Finish Quiz
                          </button>
                        )}
                      </div>
                    </div>

                    {quizView === 'score' ? (
                      <div className="space-y-4">
                        <div className="border-b border-[var(--color-rule)] pb-4">
                          <p className="text-xs font-medium text-[var(--color-muted)]">
                            {activeQuizMeta?.title ?? 'Quiz'} Result
                          </p>
                          {submitted ? (
                            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                              <strong className="text-2xl font-bold text-[var(--color-ink)] num">
                                {scoreCount} / {quizQuestions.length} Correct
                              </strong>
                              <span className="text-sm font-semibold text-[var(--color-check)] num">
                                {Math.round((scoreCount / Math.max(1, quizQuestions.length)) * 100)}%
                              </span>
                            </div>
                          ) : (
                            <p className="mt-2 text-sm text-[var(--color-muted)]">
                              Select your answers in the Quiz tab and click <strong>Finish Quiz</strong> to see your score.
                            </p>
                          )}
                        </div>

                        {submitted ? (
                          <div className="space-y-4">
                            {quizQuestions.map((q, qi) => {
                              const pickedIdx = answers[q.id];
                              const isCorrect = pickedIdx === q.correctIndex;
                              return (
                                <div
                                  key={q.id}
                                  className="border-b border-[var(--color-rule)] pb-4 last:border-b-0"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                                      {qi + 1}. {decodeHtmlEntities(q.prompt)}
                                    </p>
                                    <span
                                      className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${
                                        isCorrect
                                          ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                                          : 'bg-red-500/15 text-[var(--color-accent)]'
                                      }`}
                                    >
                                      {isCorrect ? 'Correct' : 'Incorrect'}
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs text-[var(--color-muted)]">
                                    Your answer:{' '}
                                    <strong className="text-[var(--color-ink)]">
                                      {pickedIdx !== undefined
                                        ? `${OPTION_LETTERS[pickedIdx] ?? ''}. ${decodeHtmlEntities(q.options[pickedIdx] ?? '')}`
                                        : 'Not answered'}
                                    </strong>
                                    {!isCorrect ? (
                                      <>
                                        {' · '}Correct:{' '}
                                        <strong className="text-[var(--color-check)]">
                                          {`${OPTION_LETTERS[q.correctIndex] ?? ''}. ${decodeHtmlEntities(q.options[q.correctIndex] ?? '')}`}
                                        </strong>
                                      </>
                                    ) : null}
                                  </p>
                                  {q.explanation ? (
                                    <p className="mt-2 text-xs text-[var(--color-muted)]">
                                      {decodeHtmlEntities(q.explanation)}
                                    </p>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <div>
                          <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                            {activeQuizMeta?.title ?? 'Instruction'}
                          </h3>
                          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                            Choose the correct option for each question, then click Finish Quiz.
                          </p>
                        </div>

                        <div className="space-y-6">
                          {quizQuestions.map((q, qi) => (
                            <div
                              key={q.id}
                              className="border-b border-[var(--color-rule)] pb-5 last:border-b-0"
                            >
                              <p className="text-sm font-semibold text-[var(--color-ink)]">
                                {qi + 1}. {decodeHtmlEntities(q.prompt)}
                              </p>
                              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {q.options.map((opt, oi) => {
                                  const picked = answers[q.id] === oi;
                                  const isRight = submitted && oi === q.correctIndex;
                                  const isWrong = submitted && picked && oi !== q.correctIndex;
                                  const letter = OPTION_LETTERS[oi] ?? String(oi + 1);
                                  return (
                                    <button
                                      key={`${q.id}-${oi}`}
                                      type="button"
                                      aria-pressed={picked}
                                      onClick={() =>
                                        !submitted &&
                                        setAnswers((prev) => ({ ...prev, [q.id]: oi }))
                                      }
                                      className={`flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-lms-green-border)] ${
                                        isRight
                                          ? 'border-[var(--color-lms-green-border)] bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                                          : isWrong
                                            ? 'border-[var(--color-accent)] bg-red-500/15 text-[var(--color-ink)]'
                                            : picked
                                              ? 'border-[var(--color-lms-green-border)] bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                                              : 'border-[var(--color-rule-2)] bg-transparent text-[var(--color-ink)] hover:border-[var(--color-lms-green-border)]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold ${
                                          picked || isRight
                                            ? 'border-[var(--color-lms-green-border)] bg-transparent text-[var(--color-lms-green-ink)]'
                                            : 'border-[var(--color-rule-2)] bg-transparent text-[var(--color-muted)]'
                                        }`}
                                      >
                                        {letter}
                                      </span>
                                      <span className="leading-snug">{decodeHtmlEntities(opt)}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>

        <aside className="learn-sidebar" aria-label="Lesson plan">
          <div className="learn-sidebar-head">
            <strong>Lesson Plan</strong>
            <span className="num">{lessons.length} items</span>
          </div>
          <ol className="learn-lesson-list">
            {lessons.map((lesson) => {
              const isCurrent = lesson.id === activeLesson?.id;
              const isDone = completedIds.includes(lesson.id);
              const meta = backendLessons?.find((l) => l.id === lesson.id);
              const isQuizItem = meta?.postType === 'stm-quizzes';
              const isLocked = !hasActiveSubscription && !lesson.isFreePreview;
              return (
                <li key={lesson.id}>
                  <button
                    type="button"
                    className={`learn-lesson-btn${isCurrent ? ' is-current' : ''}${isDone ? ' is-done' : ''}`}
                    onClick={() => {
                      setActiveId(lesson.id);
                      if (isQuizItem) {
                        if (selectedQuizId !== lesson.id) {
                          setAnswers({});
                          setSubmitted(false);
                          setQuizView('quiz');
                        }
                        setSelectedQuizId(lesson.id);
                        setToolTab('quiz');
                      } else {
                        setToolTab('video');
                      }
                    }}
                  >
                    <span className="num">{lesson.number}</span>
                    <span className="learn-lesson-title">{lesson.title}</span>
                    <span
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        isLocked
                          ? 'border border-[var(--color-rule)] text-[var(--color-muted)]'
                          : isCurrent
                            ? 'bg-[var(--color-lms-green)] text-[var(--color-lms-green-ink)]'
                            : 'bg-[var(--color-lms-green)]/70 text-[var(--color-lms-green-ink)]'
                      }`}
                    >
                      {isLocked ? 'Locked' : isQuizItem ? 'Quiz' : isCurrent ? 'Playing' : 'Play'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>

      <FloatingDoubtWidget
        open={chatOpen}
        onOpenChange={(nextOpen) => {
          setChatOpen(nextOpen);
          if (nextOpen) {
            const latestAdminId = messages.filter((m) => m.sender === 'admin').at(-1)?.id;
            if (latestAdminId) {
              try {
                localStorage.setItem(`mws-seen-admin-${subject.slug}`, latestAdminId);
              } catch {
                // ignore storage errors
              }
            }
            setUnreadAdminCount(0);
          }
        }}
        courseName={subject.name}
        messages={messages}
        unreadAdminCount={unreadAdminCount}
        inputValue={msgInput}
        onInputChange={setMsgInput}
        onSend={sendStudentMessage}
        onEditMessage={handleEditStudentMessage}
        onDeleteMessage={handleDeleteStudentMessage}
        error={msgError}
      />
    </div>
  );
}
