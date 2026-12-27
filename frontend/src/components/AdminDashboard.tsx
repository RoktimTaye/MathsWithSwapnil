'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, BookOpen, Eye, EyeOff, Home, Lock, LogOut, Mail, MessageSquare } from 'lucide-react';
import { CourseChatPanel } from '@/components/ui/CourseChatPanel';
import { adreLessons } from '@/content/adre-lessons';
import { subjects } from '@/content/site';
import { ApiError, authApi, type AuthUser } from '@/lib/api';
import { appendCourseMessage, createCourseMessage, deleteCourseMessage, editCourseMessage, loadCourseMessages, type CourseMessage } from '@/lib/course-messenger';

type AdminTab = 'overview' | 'courses' | 'messages';

export function AdminDashboard() {
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const unlocked = adminUser?.role === 'admin';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [selectedSlug, setSelectedSlug] = useState(subjects[0]?.slug ?? 'adre');
  const [loadedThread, setLoadedThread] = useState<{ slug: string; list: CourseMessage[] } | null>(null);
  const [countsBySlug, setCountsBySlug] = useState<Record<string, number>>({});
  const [draftsBySlug, setDraftsBySlug] = useState<Record<string, string>>({});
  const [replyError, setReplyError] = useState('');

  const selectedCourse = subjects.find((s) => s.slug === selectedSlug) ?? subjects[0];
  const replyText = selectedCourse ? (draftsBySlug[selectedCourse.slug] ?? '') : '';
  const isThreadReady = Boolean(selectedCourse && loadedThread?.slug === selectedCourse.slug);
  const visibleMessages = isThreadReady && loadedThread ? loadedThread.list : [];
  const totalMessages = Object.values(countsBySlug).reduce((sum, n) => sum + n, 0);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (cancelled) return;
        if (res.user.role === 'admin') {
          setAdminUser(res.user);
        } else {
          setAdminUser(null);
        }
      })
      .catch(() => {
        if (!cancelled) setAdminUser(null);
      })
      .finally(() => {
        if (!cancelled) setCheckedSession(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!unlocked || !selectedCourse) return;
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
  }, [unlocked, selectedCourse, tab]);

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await authApi.login({ email: emailInput.trim(), password: passInput });
      if (res.user.role !== 'admin') {
        await authApi.logout().catch(() => {});
        setAuthError('Admin role required to access this portal.');
        return;
      }
      setAdminUser(res.user);
      setPassInput('');
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Unable to verify admin session with backend.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLock() {
    setAuthError('');
    try {
      await authApi.logout();
      setAdminUser(null);
      setPassInput('');
    } catch {
      setReplyError('Unable to sign out right now. Please try again.');
    }
  }

  async function verifyAdminSession(): Promise<boolean> {
    try {
      const res = await authApi.me();
      if (res.user.role === 'admin') {
        setAdminUser(res.user);
        return true;
      }
      setAdminUser(null);
      return false;
    } catch {
      setAdminUser(null);
      return false;
    }
  }

  async function sendAdminReply() {
    const targetSlug = selectedCourse?.slug;
    if (!targetSlug || !selectedCourse || !isThreadReady) return;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      throw new Error('Unauthorized');
    }
    const text = (draftsBySlug[targetSlug] ?? '').trim();
    if (!text) return;

    const reply = createCourseMessage('admin', adminUser?.fullName || 'Swapnil Boruah', text);
    const result = appendCourseMessage(targetSlug, selectedCourse.name, reply);
    if (!result.ok) {
      setReplyError('Unable to save reply to browser storage. Please try again.');
      throw new Error('Storage write failed');
    }
    setReplyError('');
    setDraftsBySlug((prev) => ({ ...prev, [targetSlug]: '' }));
    setLoadedThread({ slug: targetSlug, list: result.messages });
    setCountsBySlug((prev) => ({ ...prev, [targetSlug]: result.messages.length }));
  }

  async function handleEditAdminMessage(id: string, nextText: string) {
    if (!selectedCourse) return;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      return;
    }
    const result = editCourseMessage(selectedCourse.slug, selectedCourse.name, id, nextText);
    if (!result.ok) {
      setReplyError('Unable to update message in browser storage.');
      return;
    }
    setReplyError('');
    setLoadedThread({ slug: selectedCourse.slug, list: result.messages });
  }

  async function handleDeleteAdminMessage(id: string) {
    if (!selectedCourse) return;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      return;
    }
    const result = deleteCourseMessage(selectedCourse.slug, selectedCourse.name, id);
    if (!result.ok) {
      setReplyError('Unable to delete message from browser storage.');
      return;
    }
    setReplyError('');
    setLoadedThread({ slug: selectedCourse.slug, list: result.messages });
    setCountsBySlug((prev) => ({ ...prev, [selectedCourse.slug]: result.messages.length }));
  }

  if (!checkedSession) {
    return (
      <div className="portal-dashboard">
        <p className="portal-note">Checking admin session…</p>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="portal-shell">
        <div className="portal-info">
          <span className="shery-bracket-tag">
            <span className="cb tl" aria-hidden="true" />
            <span className="cb tr" aria-hidden="true" />
            <span className="cb bl" aria-hidden="true" />
            <span className="cb br" aria-hidden="true" />
            ADMIN PORTAL
          </span>
          <h1>
            Swapnil Sir <span className="italic-accent">control</span> desk.
          </h1>
          <p>
            Enter the admin password to view course summary, check lectures, and reply to student messages.
          </p>
        </div>

        <form onSubmit={handleUnlock} noValidate autoComplete="off" className="w-full space-y-4">
          <style>{`
            #admin-email-input:focus,
            #admin-email-input:focus-visible,
            #admin-pass-input:focus,
            #admin-pass-input:focus-visible {
              outline: none !important;
              box-shadow: none !important;
            }
          `}</style>
          <div>
            <label htmlFor="admin-email-input" className="mb-1.5 block pl-3 text-xs font-semibold text-muted-foreground">
              Admin email
            </label>
            <div className="flex w-full items-center gap-2 rounded-full border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] px-3 py-1.5 transition-[border-color,box-shadow] focus-within:border-[var(--color-accent)] focus-within:shadow-[0_0_0_3px_var(--color-accent-soft)]">
              <Mail className="h-4 w-4 shrink-0 text-foreground/75" aria-hidden="true" />
              <input
                id="admin-email-input"
                type="email"
                name="mws-admin-email"
                autoComplete="username"
                placeholder="admin@mathswithswapnil.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="h-9 w-0 flex-grow bg-transparent text-sm text-foreground placeholder:text-foreground/50"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-pass-input" className="mb-1.5 block pl-3 text-xs font-semibold text-muted-foreground">
              Admin password
            </label>
            <div className="flex w-full items-center gap-2 rounded-full border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] px-3 py-1.5 transition-[border-color,box-shadow] focus-within:border-[var(--color-accent)] focus-within:shadow-[0_0_0_3px_var(--color-accent-soft)]">
              <Lock className="h-4 w-4 shrink-0 text-foreground/75" aria-hidden="true" />
              <input
                id="admin-pass-input"
                type={showPass ? 'text' : 'password'}
                name="mws-admin-pass"
                autoComplete="new-password"
                placeholder="Enter admin password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                className="h-9 w-0 flex-grow bg-transparent text-sm text-foreground placeholder:text-foreground/50"
                required
              />
              <button
                type="button"
                aria-label={showPass ? 'Hide password' : 'Show password'}
                onClick={() => setShowPass(!showPass)}
                className="rounded-full p-1.5 text-foreground/75 transition-colors hover:text-foreground"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {authError ? (
            <p className="portal-error" role="alert">
              {authError}
            </p>
          ) : null}

          <button type="submit" disabled={authLoading} className="button button-red w-full justify-center">
            <span>{authLoading ? 'Verifying…' : 'Open Admin Dashboard'}</span>
          </button>
        </form>
      </div>
    );
  }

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
        <button type="button" onClick={handleLock} aria-label="Lock admin dashboard" title="Sign out">
          <LogOut size={18} />
        </button>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div>
            <h1>Admin Dashboard</h1>
            <span className="adm-preview-badge">Swapnil Boruah</span>
          </div>
          <div className="adm-top-actions">
            <button type="button" className="button button-outline" onClick={handleLock}>
              <LogOut size={15} aria-hidden="true" />
              <span>Sign out</span>
            </button>
            <Image src="/images/swapnil-portrait.jpeg" alt="Swapnil Boruah" width={36} height={36} className="adm-avatar" />
          </div>
        </header>

        {tab === 'overview' ? (
          <>
            <div className="adm-top-grid">
              <div className="adm-card">
                <span className="adm-card-label">Active Course</span>
                <div className="adm-kpi-inline num">
                  <strong>₹{subjects[0]?.price ?? 499}</strong>
                  <span>/ {subjects[0]?.students ?? 84} enrolled</span>
                </div>
                <p className="adm-empty-copy">{subjects[0]?.name}</p>
              </div>

              <div className="adm-card">
                <span className="adm-card-label">Total Lectures</span>
                <div className="adm-kpi-inline num">
                  <strong>{adreLessons.length}</strong>
                  <span>ADRE Basic Maths</span>
                </div>
                <p className="adm-empty-copy">Recorded &amp; Live curriculum ready</p>
              </div>

              <div className="adm-card">
                <span className="adm-card-label">Course Messages</span>
                <div className="adm-kpi-inline num">
                  <strong>{totalMessages}</strong>
                  <span>across {subjects.length} course</span>
                </div>
                <p className="adm-empty-copy">Student doubts &amp; replies</p>
              </div>
            </div>

            <div className="adm-bottom-grid">
              <div className="adm-alert-card">
                <div>
                  <strong>Course Messenger</strong>
                  <p>Read student doubts by course and reply directly.</p>
                </div>
                <button type="button" onClick={() => setTab('messages')} className="adm-alert-btn">
                  <span>Open Messages</span>
                  <ArrowUpRight size={15} />
                </button>
              </div>

              <div className="adm-col">
                <h2>Quick Links</h2>
                <Link href="/courses/adre" className="adm-item-card">
                  <span className="adm-tag is-dark">Public</span>
                  <strong>ADRE Maths Course Page</strong>
                  <p>View public pricing, syllabus &amp; Razorpay checkout.</p>
                </Link>
                <Link href="/learn/adre" className="adm-item-card">
                  <span className="adm-tag is-red">Player</span>
                  <strong>Course Player Preview</strong>
                  <p>Check 52 lectures, notes, quiz &amp; student messenger.</p>
                </Link>
              </div>
            </div>
          </>
        ) : null}

        {tab === 'courses' ? (
          <div className="adm-list-grid">
            {subjects.map((s) => (
              <Link key={s.slug} href={`/courses/${s.slug}`} className="adm-item-card">
                <span className="adm-tag is-red">{s.tag}</span>
                <strong>{s.name}</strong>
                <p>{s.detail}</p>
                <small className="num">₹{s.price} (was ₹{s.originalPrice}) · {adreLessons.length} lectures</small>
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

            <CourseChatPanel
              title={`${selectedCourse?.name ?? 'Course'} — Student Messages`}
              subtitle="Replies sync to Student Course Messenger"
              messages={visibleMessages}
              viewerRole="admin"
              inputValue={replyText}
              onInputChange={(val) => {
                if (!selectedCourse) return;
                setDraftsBySlug((prev) => ({ ...prev, [selectedCourse.slug]: val }));
              }}
              onSend={sendAdminReply}
              onEditMessage={handleEditAdminMessage}
              onDeleteMessage={handleDeleteAdminMessage}
              placeholder={`Reply as Swapnil Boruah in ${selectedCourse?.name ?? 'course'}...`}
              sendLabel="Reply"
              disabled={!isThreadReady}
              loading={!isThreadReady}
              error={replyError}
              heightClassName="h-[520px]"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
