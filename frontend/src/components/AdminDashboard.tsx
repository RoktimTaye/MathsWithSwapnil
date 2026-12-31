'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, Eye, EyeOff, LayoutDashboard, Lock, LogOut, Mail, MessageSquare, Trash2 } from 'lucide-react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { CourseChatPanel } from '@/components/ui/CourseChatPanel';
import { LoaderThree } from '@/components/ui/loader';
import { LoadingButton } from '@/components/ui/loading-button';
import { Sidebar, SidebarBody, SidebarButton, SidebarLink } from '@/components/ui/sidebar';
import { subjects, type Subject } from '@/content/site';
import { ApiError, authApi, coursesApi, messagesApi, notesApi, type AuthUser, type BackendCourse, type CourseNoteItem } from '@/lib/api';
import { mapBackendCourseToSubject } from '@/lib/courses';
import { type CourseMessage } from '@/lib/course-messenger';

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
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [uploadStatusBySlug, setUploadStatusBySlug] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [noteTitleBySlug, setNoteTitleBySlug] = useState<Record<string, string>>({});
  const [notesBySlug, setNotesBySlug] = useState<Record<string, CourseNoteItem[]>>({});
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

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
    notesApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const grouped: Record<string, CourseNoteItem[]> = {};
        for (const n of res.notes ?? []) {
          const key = n.courseSlug.toLowerCase();
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(n);
        }
        setNotesBySlug(grouped);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    let cancelled = false;
    if (!selectedCourse) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setCountsBySlug({});
        setLoadedThread(null);
      });
      return () => {
        cancelled = true;
      };
    }

    const slug = selectedCourse.slug;
    Promise.all([messagesApi.counts(), messagesApi.list(slug)])
      .then(([countsRes, threadRes]) => {
        if (cancelled) return;
        setCountsBySlug(countsRes.countsBySlug ?? {});
        const mapped: CourseMessage[] = (threadRes.messages ?? []).map((m) => ({
          id: m.id,
          sender: m.sender,
          senderName: m.senderName,
          lessonTitle: m.lessonTitle,
          text: m.text,
          sentAt: new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }));
        setLoadedThread({ slug, list: mapped });
      })
      .catch(() => {
        if (!cancelled) setLoadedThread({ slug, list: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [unlocked, selectedCourse, tab]);

  async function submitUnlock() {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await authApi.login({ email: emailInput.trim(), password: passInput });
      if (res.user.role !== 'admin') {
        await authApi.logout().catch(() => {});
        const msg = 'Admin role required to access this portal.';
        setAuthError(msg);
        throw new Error(msg);
      }
      setAdminUser(res.user);
      setPassInput('');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to verify admin session with backend.';
      setAuthError(msg);
      throw err;
    } finally {
      setAuthLoading(false);
    }
  }

  function handleUnlock(e: FormEvent) {
    e.preventDefault();
    void submitUnlock().catch(() => {});
  }

  async function handleUploadCoursePdf(courseSlug: string, courseName: string, file: File | null) {
    if (!file) return;
    setUploadingSlug(courseSlug);
    setUploadStatusBySlug((prev) => ({
      ...prev,
      [courseSlug]: { ok: true, text: 'Uploading PDF to Drive...' }
    }));
    const customTitle = (noteTitleBySlug[courseSlug] ?? '').trim();
    const title = customTitle || file.name.replace(/\.pdf$/i, '') || 'Course Notes';
    try {
      const uploadedRes = await notesApi.upload({
        courseSlug,
        folderName: courseName,
        title,
        file
      });
      setNoteTitleBySlug((prev) => ({ ...prev, [courseSlug]: '' }));
      setNotesBySlug((prev) => {
        const key = courseSlug.toLowerCase();
        const current = prev[key] ?? [];
        return { ...prev, [key]: [...current, uploadedRes.note] };
      });
      setUploadStatusBySlug((prev) => ({
        ...prev,
        [courseSlug]: { ok: true, text: `Uploaded "${title}"` }
      }));
    } catch (err) {
      setUploadStatusBySlug((prev) => ({
        ...prev,
        [courseSlug]: {
          ok: false,
          text: err instanceof ApiError ? err.message : 'PDF upload failed.'
        }
      }));
    } finally {
      setUploadingSlug(null);
    }
  }

  async function handleDeleteCoursePdf(courseSlug: string, note: CourseNoteItem) {
    setDeletingNoteId(note.id);
    try {
      await notesApi.delete(note.id);
      setNotesBySlug((prev) => {
        const key = courseSlug.toLowerCase();
        return {
          ...prev,
          [key]: (prev[key] ?? []).filter((n) => n.id !== note.id)
        };
      });
      setUploadStatusBySlug((prev) => ({
        ...prev,
        [courseSlug]: { ok: true, text: `Deleted "${note.title}"` }
      }));
    } catch (err) {
      setUploadStatusBySlug((prev) => ({
        ...prev,
        [courseSlug]: {
          ok: false,
          text: err instanceof ApiError ? err.message : 'Unable to delete PDF.'
        }
      }));
    } finally {
      setDeletingNoteId(null);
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
    if (!targetSlug || !isThreadReady) return;
    const submittedText = draftsBySlug[targetSlug] ?? '';
    const text = submittedText.trim();
    if (!text) return;

    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      throw new Error('Unauthorized');
    }

    try {
      const res = await messagesApi.send(targetSlug, { content: text });
      const m = res.message;
      const nextItem: CourseMessage = {
        id: m.id,
        sender: m.sender,
        senderName: m.senderName,
        lessonTitle: m.lessonTitle,
        text: m.text,
        sentAt: new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setReplyError('');
      setDraftsBySlug((prev) =>
        prev[targetSlug] === submittedText ? { ...prev, [targetSlug]: '' } : prev
      );
      setCountsBySlug((prev) => ({ ...prev, [targetSlug]: (prev[targetSlug] ?? 0) + 1 }));
      if (selectedSlugRef.current === targetSlug) {
        setLoadedThread((prev) =>
          prev && prev.slug === targetSlug
            ? { slug: targetSlug, list: [...prev.list, nextItem] }
            : { slug: targetSlug, list: [nextItem] }
        );
      }
    } catch (err) {
      setReplyError(err instanceof ApiError ? err.message : 'Unable to send reply.');
      throw err;
    }
  }

  async function handleEditAdminMessage(id: string, nextText: string): Promise<boolean> {
    const targetSlug = selectedCourse?.slug;
    if (!targetSlug) return false;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      return false;
    }
    try {
      const res = await messagesApi.edit(targetSlug, id, nextText);
      setReplyError('');
      if (selectedSlugRef.current === targetSlug) {
        setLoadedThread((prev) =>
          prev && prev.slug === targetSlug
            ? {
                slug: targetSlug,
                list: prev.list.map((m) =>
                  m.id === id ? { ...m, text: res.message.text, edited: true } : m
                )
              }
            : prev
        );
      }
      return true;
    } catch (err) {
      setReplyError(err instanceof ApiError ? err.message : 'Unable to update message.');
      return false;
    }
  }

  async function handleDeleteAdminMessage(id: string) {
    const targetSlug = selectedCourse?.slug;
    if (!targetSlug) return;
    if (!(await verifyAdminSession())) {
      setReplyError('Admin session expired. Please sign in again.');
      return;
    }
    try {
      await messagesApi.remove(targetSlug, id);
      setReplyError('');
      setCountsBySlug((prev) => ({
        ...prev,
        [targetSlug]: Math.max(0, (prev[targetSlug] ?? 1) - 1)
      }));
      if (selectedSlugRef.current === targetSlug) {
        setLoadedThread((prev) =>
          prev && prev.slug === targetSlug
            ? { slug: targetSlug, list: prev.list.filter((m) => m.id !== id) }
            : prev
        );
      }
    } catch (err) {
      setReplyError(err instanceof ApiError ? err.message : 'Unable to delete message.');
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

          <LoadingButton
            onAction={submitUnlock}
            pendingLabel="Verifying…"
            successLabel="Unlocked"
            errorLabel="Try again"
            disabled={authLoading}
            className="w-full !h-11"
          >
            Open Admin Dashboard
          </LoadingButton>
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
              const uploadState = uploadStatusBySlug[s.slug];
              const isUploading = uploadingSlug === s.slug;
              return (
                <div key={s.slug} className="adm-item-card flex flex-col gap-3">
                  <Link href={`/courses/${s.slug}`} className="flex flex-col gap-1.5">
                    <span className="adm-tag is-red w-fit">{s.tag}</span>
                    <strong>{s.name}</strong>
                    <p>{s.detail}</p>
                    <small className="num">₹{s.price}{s.originalPrice > s.price ? ` (was ₹${s.originalPrice})` : ''} · {count} lectures</small>
                  </Link>
                  <div className="mt-1 border-t border-[var(--color-rule)] pt-3 space-y-2">
                    <p className="text-xs font-semibold text-[var(--color-ink)]">Upload Course Notes PDF</p>
                    <input
                      type="text"
                      value={noteTitleBySlug[s.slug] ?? ''}
                      onChange={(e) =>
                        setNoteTitleBySlug((prev) => ({ ...prev, [s.slug]: e.target.value }))
                      }
                      placeholder="Note title (optional)"
                      className="h-9 w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-2.5 text-xs text-[var(--color-ink)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="button button-outline cursor-pointer !min-h-0 !px-3 !py-1.5 text-xs">
                        <span>{isUploading ? 'Uploading...' : 'Select PDF'}</span>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          disabled={isUploading}
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            e.target.value = '';
                            void handleUploadCoursePdf(s.slug, s.name, file);
                          }}
                        />
                      </label>
                      <Link href="/notes" className="text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4">
                        View Notes
                      </Link>
                    </div>
                    {uploadState ? (
                      <p
                        className={`text-xs font-medium ${uploadState.ok ? 'text-emerald-500' : 'text-red-500'}`}
                        role="status"
                      >
                        {uploadState.text}
                      </p>
                    ) : null}
                    {(notesBySlug[s.slug.toLowerCase()] ?? []).length > 0 ? (
                      <ul className="space-y-1.5 pt-1">
                        {(notesBySlug[s.slug.toLowerCase()] ?? []).map((note) => (
                          <li key={note.id} className="flex items-center justify-between gap-2 text-xs text-[var(--color-muted)]">
                            <Link href={`/notes/${note.id}`} className="truncate hover:text-[var(--color-ink)]">
                              • {note.title}
                            </Link>
                            <div className="flex shrink-0 items-center gap-2">
                              {note.pageCount ? <span className="num">{note.pageCount}p</span> : null}
                              <button
                                type="button"
                                disabled={deletingNoteId === note.id}
                                onClick={() => void handleDeleteCoursePdf(s.slug, note)}
                                aria-label={`Delete ${note.title}`}
                                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-red-500 transition-colors hover:bg-red-500/10 disabled:opacity-40"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                <span>{deletingNoteId === note.id ? '...' : 'Delete'}</span>
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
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
