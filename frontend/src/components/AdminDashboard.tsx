'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, Eye, EyeOff, LayoutDashboard, Lock, LogOut, Mail, MessageSquare } from 'lucide-react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { CourseChatPanel } from '@/components/ui/CourseChatPanel';
import { LoaderThree } from '@/components/ui/loader';
import { Sidebar, SidebarBody, SidebarButton, SidebarLink } from '@/components/ui/sidebar';
import { subjects, type Subject } from '@/content/site';
import { ApiError, authApi, coursesApi, type AuthUser, type BackendCourse } from '@/lib/api';
import { mapBackendCourseToSubject } from '@/lib/courses';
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [backendCourses, setBackendCourses] = useState<BackendCourse[]>([]);
  const [adminCourses, setAdminCourses] = useState<Subject[]>([...subjects]);
  const [selectedSlug, setSelectedSlug] = useState(subjects[0]?.slug ?? '');
  const [loadedThread, setLoadedThread] = useState<{ slug: string; list: CourseMessage[] } | null>(null);
  const [countsBySlug, setCountsBySlug] = useState<Record<string, number>>({});
  const [draftsBySlug, setDraftsBySlug] = useState<Record<string, string>>({});
  const [replyError, setReplyError] = useState('');
  const [signOutError, setSignOutError] = useState('');

  const selectedCourse = adminCourses.find((s) => s.slug === selectedSlug) ?? adminCourses[0];
  const selectedSlugRef = useRef<string | undefined>(selectedCourse?.slug);
  useEffect(() => {
    selectedSlugRef.current = selectedCourse?.slug;
  }, [selectedCourse?.slug]);
  const primaryCourse = adminCourses[0];
  const totalLectures = backendCourses.reduce((sum, c) => sum + (c.lessonsCount ?? 0), 0);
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
    if (!unlocked) return;
    let cancelled = false;
    coursesApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const list = res.courses ?? [];
        setBackendCourses(list);
        const mapped = list.map((c, idx) => mapBackendCourseToSubject(c, idx));
        setAdminCourses(mapped);
        if (mapped.length > 0) {
          setSelectedSlug((prev) =>
            mapped.some((c) => c.slug === prev) ? prev : mapped[0].slug
          );
        }
      })
      .catch(() => {
        // Keep current courses if backend is temporarily unreachable
      });
    return () => {
      cancelled = true;
    };
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    let cancelled = false;
    const id = window.setTimeout(() => {
      if (cancelled) return;
      if (!selectedCourse) {
        setCountsBySlug({});
        setLoadedThread(null);
        return;
      }
      const nextCounts: Record<string, number> = {};
      for (const s of adminCourses) {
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
  }, [unlocked, selectedCourse, adminCourses, tab]);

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
    setSignOutError('');
    try {
      await authApi.logout();
      setAdminUser(null);
      setPassInput('');
    } catch {
      setSignOutError('Unable to sign out right now. Please try again.');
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
    const targetName = selectedCourse?.name;
    if (!targetSlug || !targetName || !isThreadReady) return;
    const submittedText = draftsBySlug[targetSlug] ?? '';
    const text = submittedText.trim();
    if (!text) return;

    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      throw new Error('Unauthorized');
    }

    const reply = createCourseMessage('admin', adminUser?.fullName || 'Swapnil Boruah', text);
    const result = appendCourseMessage(targetSlug, targetName, reply);
    if (!result.ok) {
      setReplyError('Unable to save reply to browser storage. Please try again.');
      throw new Error('Storage write failed');
    }
    setReplyError('');
    setDraftsBySlug((prev) =>
      prev[targetSlug] === submittedText ? { ...prev, [targetSlug]: '' } : prev
    );
    setCountsBySlug((prev) => ({ ...prev, [targetSlug]: result.messages.length }));
    if (selectedSlugRef.current === targetSlug) {
      setLoadedThread({ slug: targetSlug, list: result.messages });
    }
  }

  async function handleEditAdminMessage(id: string, nextText: string): Promise<boolean> {
    const targetSlug = selectedCourse?.slug;
    const targetName = selectedCourse?.name;
    if (!targetSlug || !targetName) return false;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      return false;
    }
    const result = editCourseMessage(targetSlug, targetName, id, nextText);
    if (!result.ok) {
      setReplyError('Unable to update message in browser storage.');
      return false;
    }
    setReplyError('');
    if (selectedSlugRef.current === targetSlug) {
      setLoadedThread({ slug: targetSlug, list: result.messages });
    }
    return true;
  }

  async function handleDeleteAdminMessage(id: string) {
    const targetSlug = selectedCourse?.slug;
    const targetName = selectedCourse?.name;
    if (!targetSlug || !targetName) return;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      return;
    }
    const result = deleteCourseMessage(targetSlug, targetName, id);
    if (!result.ok) {
      setReplyError('Unable to delete message from browser storage.');
      return;
    }
    setReplyError('');
    setCountsBySlug((prev) => ({ ...prev, [targetSlug]: result.messages.length }));
    if (selectedSlugRef.current === targetSlug) {
      setLoadedThread({ slug: targetSlug, list: result.messages });
    }
  }

  if (!checkedSession) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LoaderThree className="h-16 w-16" />
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to site</span>
          </Link>
          <AnimatedThemeToggler />
        </div>
        <div className="mb-6">
          <span className="shery-bracket-tag">
            <span className="cb tl" aria-hidden="true" />
            <span className="cb tr" aria-hidden="true" />
            <span className="cb bl" aria-hidden="true" />
            <span className="cb br" aria-hidden="true" />
            ADMIN PORTAL
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
            Swapnil Sir <span className="italic-accent">control</span> desk.
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Sign in with your admin account to manage courses and reply to student messages.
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
    <div className="flex min-h-dvh w-full flex-col bg-[var(--color-paper)] md:flex-row">
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen}>
        <SidebarBody className="justify-between gap-8 md:min-h-dvh">
            <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
              <div className="flex items-center gap-2.5 px-2 py-1">
                <Image
                  src="/images/mws-mark.png"
                  alt="Maths With Swapnil"
                  width={26}
                  height={26}
                  className="adm-mark-invert h-6 w-6 shrink-0 object-contain"
                />
                {sidebarOpen ? (
                  <span className="truncate text-sm font-semibold whitespace-nowrap text-[var(--color-ink)]">
                    Maths With Swapnil
                  </span>
                ) : null}
              </div>

              <div className="mt-7 flex flex-col gap-1.5">
                <SidebarButton
                  label="Overview"
                  active={tab === 'overview'}
                  icon={<LayoutDashboard className="h-5 w-5" />}
                  onClick={() => setTab('overview')}
                />
                <SidebarButton
                  label="Courses"
                  active={tab === 'courses'}
                  icon={<BookOpen className="h-5 w-5" />}
                  onClick={() => setTab('courses')}
                />
                <SidebarButton
                  label="Messenger"
                  active={tab === 'messages'}
                  icon={<MessageSquare className="h-5 w-5" />}
                  onClick={() => setTab('messages')}
                />
                <SidebarLink
                  link={{
                    label: 'Public site',
                    href: '/',
                    icon: <ArrowLeft className="h-5 w-5" />
                  }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-[var(--color-rule)] pt-4">
              <div className="flex items-center gap-2.5 px-2 py-1">
                <Image
                  src="/images/swapnil-hero.png"
                  alt={adminUser?.fullName || 'Swapnil Boruah'}
                  width={28}
                  height={28}
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                />
                {sidebarOpen ? (
                  <span className="truncate text-xs font-medium text-[var(--color-ink)]">
                    {adminUser?.fullName || 'Swapnil Boruah'}
                  </span>
                ) : null}
              </div>
              <SidebarButton
                label="Sign out"
                icon={<LogOut className="h-5 w-5" />}
                onClick={handleLock}
              />
            </div>
          </SidebarBody>
        </Sidebar>
      <div className="adm-main flex-1 min-w-0 px-5 py-6 sm:px-8 sm:py-8">
        <header className="adm-topbar">
          <div>
            <h1>Admin Dashboard</h1>
            <span className="text-sm font-medium text-[var(--color-muted)]">
              {adminUser?.fullName || 'Swapnil Boruah'}
            </span>
          </div>
          <div className="adm-top-actions">
            {signOutError ? (
              <span className="text-xs font-medium text-red-500" role="alert">
                {signOutError}
              </span>
            ) : null}
            <AnimatedThemeToggler />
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
                  <strong>{primaryCourse ? `₹${primaryCourse.price}` : '—'}</strong>
                  <span>{primaryCourse ? `/ ${primaryCourse.students ?? 0} enrolled` : 'No active courses'}</span>
                </div>
                <p className="adm-empty-copy">{primaryCourse?.name ?? 'No courses published yet'}</p>
              </div>

              <div className="adm-card">
                <span className="adm-card-label">Total Lectures</span>
                <div className="adm-kpi-inline num">
                  <strong>{totalLectures}</strong>
                  <span>{primaryCourse?.name ?? 'Course curriculum'}</span>
                </div>
                <p className="adm-empty-copy">Recorded &amp; Live curriculum ready</p>
              </div>

              <div className="adm-card">
                <span className="adm-card-label">Course Messages</span>
                <div className="adm-kpi-inline num">
                  <strong>{totalMessages}</strong>
                  <span>across {adminCourses.length} {adminCourses.length === 1 ? 'course' : 'courses'}</span>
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
                <Link href={primaryCourse ? `/courses/${primaryCourse.slug}` : '/courses'} className="adm-item-card">
                  <span className="adm-tag is-dark">Public</span>
                  <strong>{primaryCourse ? `${primaryCourse.name} Page` : 'All Courses Page'}</strong>
                  <p>View public pricing, syllabus &amp; Razorpay checkout.</p>
                </Link>
                <Link href={primaryCourse ? `/learn/${primaryCourse.slug}` : '/courses'} className="adm-item-card">
                  <span className="adm-tag is-red">Player</span>
                  <strong>Course Player Preview</strong>
                  <p>Check {totalLectures} lectures, notes, quiz &amp; student messenger.</p>
                </Link>
              </div>
            </div>
          </>
        ) : null}

        {tab === 'courses' ? (
          <div className="adm-list-grid">
            {adminCourses.map((s) => {
              const raw = backendCourses.find((c) => c.slug === s.slug);
              const count = raw?.lessonsCount ?? s.modules.length;
              return (
                <Link key={s.slug} href={`/courses/${s.slug}`} className="adm-item-card">
                  <span className="adm-tag is-red">{s.tag}</span>
                  <strong>{s.name}</strong>
                  <p>{s.detail}</p>
                  <small className="num">₹{s.price}{s.originalPrice > s.price ? ` (was ₹${s.originalPrice})` : ''} · {count} lectures</small>
                </Link>
              );
            })}
          </div>
        ) : null}

        {tab === 'messages' ? (
          <div className="grid min-h-[540px] overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="flex flex-col border-b border-[var(--color-rule)] bg-[var(--color-paper-2)] lg:border-r lg:border-b-0">
              <div className="border-b border-[var(--color-rule)] px-4 py-3 text-xs font-semibold text-[var(--color-muted)]">
                Course Channels
              </div>
              <div className="divide-y divide-[var(--color-rule)]">
                {adminCourses.map((s) => {
                  const count = countsBySlug[s.slug] ?? 0;
                  const active = selectedSlug === s.slug;
                  return (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => {
                        if (s.slug !== selectedSlug) {
                          setLoadedThread(null);
                          setReplyError('');
                          setSelectedSlug(s.slug);
                        }
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-sm transition-colors ${
                        active
                          ? 'border-l-2 border-l-[#ff0000] bg-[var(--color-surface-card)] font-semibold text-[var(--color-ink)]'
                          : 'text-[var(--color-muted)] hover:bg-[var(--color-surface-card)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      <span className="truncate">{s.name}</span>
                      <span className="ml-2 shrink-0 text-xs tabular-nums text-[var(--color-muted)]">
                        {count} {count === 1 ? 'msg' : 'msgs'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {selectedCourse ? (
              <CourseChatPanel
                title={`${selectedCourse.name} — Student Messages`}
                subtitle="Replies sync to Student Course Messenger"
                messages={visibleMessages}
                viewerRole="admin"
                inputValue={replyText}
                onInputChange={(val) => {
                  setDraftsBySlug((prev) => ({ ...prev, [selectedCourse.slug]: val }));
                }}
                onSend={sendAdminReply}
                onEditMessage={handleEditAdminMessage}
                onDeleteMessage={handleDeleteAdminMessage}
                placeholder={`Reply as Swapnil Boruah in ${selectedCourse.name}...`}
                sendLabel="Reply"
                disabled={!isThreadReady}
                loading={!isThreadReady}
                error={replyError}
                heightClassName="h-[560px] rounded-none border-0"
              />
            ) : (
              <div className="flex h-[560px] items-center justify-center p-6 text-sm text-[var(--color-muted)]">
                No course channels yet. Courses added from WordPress will appear here.
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
