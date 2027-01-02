'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, BookOpen, Eye, EyeOff, LayoutDashboard, Lock, LogOut, Mail, MessageSquare, Trash2, Upload, Users } from 'lucide-react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { CourseChatPanel } from '@/components/ui/CourseChatPanel';
import { LoaderThree } from '@/components/ui/loader';
import { LoadingButton } from '@/components/ui/loading-button';
import { Sidebar, SidebarBody, SidebarButton, SidebarLink } from '@/components/ui/sidebar';
import { subjects, type Subject } from '@/content/site';
import { adminEnrollmentsApi, ApiError, authApi, coursesApi, messagesApi, notesApi, type AdminAnalyticsResponse, type AdminEnrollmentItem, type AuthUser, type BackendCourse, type CourseNoteItem } from '@/lib/api';
import { mapBackendCourseToSubject } from '@/lib/courses';
import { type CourseMessage } from '@/lib/course-messenger';

type AdminTab = 'overview' | 'courses' | 'students' | 'messages';

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseStudentsCsv(rawText: string): Array<{ email: string; fullName?: string; courseId?: string }> {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const emailIdx = header.indexOf('email');
  const hasHeader = emailIdx !== -1;
  const firstIdx = header.indexOf('first_name');
  const lastIdx = header.indexOf('last_name');
  const courseIdx = header.indexOf('course_ids');

  const start = hasHeader ? 1 : 0;
  const rows: Array<{ email: string; fullName?: string; courseId?: string }> = [];
  for (let i = start; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const email = (hasHeader ? cols[emailIdx] : cols[0])?.trim() || '';
    if (!email) continue;
    const first = firstIdx !== -1 ? cols[firstIdx]?.trim() || '' : '';
    const last = lastIdx !== -1 ? cols[lastIdx]?.trim() || '' : '';
    const fullName = `${first} ${last}`.trim() || undefined;
    const courseId =
      courseIdx !== -1
        ? (cols[courseIdx] ?? '').trim()
        : !hasHeader && cols.length >= 2
          ? (cols[1] ?? '').trim()
          : undefined;
    rows.push({ email, fullName, courseId });
  }
  return rows;
}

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
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadRetryKey, setThreadRetryKey] = useState(0);
  const loadedThreadRef = useRef<{ slug: string; list: CourseMessage[] } | null>(null);
  useEffect(() => {
    loadedThreadRef.current = loadedThread;
  }, [loadedThread]);
  const [countsBySlug, setCountsBySlug] = useState<Record<string, number>>({});
  const [draftsBySlug, setDraftsBySlug] = useState<Record<string, string>>({});
  const [replyError, setReplyError] = useState('');
  const [signOutError, setSignOutError] = useState('');
  const [uploadingSlugs, setUploadingSlugs] = useState<Record<string, boolean>>({});
  const [uploadStatusBySlug, setUploadStatusBySlug] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [noteTitleBySlug, setNoteTitleBySlug] = useState<Record<string, string>>({});
  const [notesBySlug, setNotesBySlug] = useState<Record<string, CourseNoteItem[]>>({});
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const notesMutationVersionRef = useRef(0);
  const msgMutationVersionRef = useRef<Record<string, number>>({});
  const countsMutationVersionRef = useRef(0);
  const sessionGenRef = useRef(0);

  // Student manual grant & CSV migration state
  const [grantEmail, setGrantEmail] = useState('');
  const [grantName, setGrantName] = useState('');
  const [grantCourseSlug, setGrantCourseSlug] = useState(subjects[0]?.slug ?? '');
  const [grantDays, setGrantDays] = useState('30');
  const [grantExpiresAt, setGrantExpiresAt] = useState('');
  const [grantStatus, setGrantStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [granting, setGranting] = useState(false);

  const [csvText, setCsvText] = useState('');
  const [csvDays, setCsvDays] = useState('30');
  const [csvStatus, setCsvStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const [enrolledStudents, setEnrolledStudents] = useState<AdminEnrollmentItem[]>([]);
  const [rosterSlug, setRosterSlug] = useState('');
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');
  const [studentsActionError, setStudentsActionError] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState('');
  const editRevRef = useRef(0);
  const [updatingEmail, setUpdatingEmail] = useState<string | null>(null);
  const [revokingEmail, setRevokingEmail] = useState<string | null>(null);
  const [togglingEnrollSlugs, setTogglingEnrollSlugs] = useState<Record<string, boolean>>({});
  const enrollToggleSeqRef = useRef<Record<string, number>>({});
  const [enrollToggleError, setEnrollToggleError] = useState('');
  const [coursesLoadError, setCoursesLoadError] = useState('');
  const [coursesRetryKey, setCoursesRetryKey] = useState(0);
  const [notesLoadError, setNotesLoadError] = useState('');
  const [notesRetryKey, setNotesRetryKey] = useState(0);

  // Overview analytics state
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [analyticsError, setAnalyticsError] = useState(false);
  const [analyticsRetryKey, setAnalyticsRetryKey] = useState(0);
  const [analyticsDays, setAnalyticsDays] = useState<7 | 14 | 30>(30);
  const [chartMetric, setChartMetric] = useState<'enrollments' | 'revenue'>('enrollments');
  const [selectedChartDate, setSelectedChartDate] = useState<string | null>(null);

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
    Promise.resolve().then(() => {
      if (!cancelled) setCoursesLoadError('');
    });
    coursesApi
      .list()
      .then((res) => {
        if (cancelled) return;
        setCoursesLoadError('');
        const list = res.courses ?? [];
        setBackendCourses(list);
        const mapped = list.map((c, idx) => mapBackendCourseToSubject(c, idx));
        setAdminCourses(mapped);
        if (mapped.length > 0) {
          setSelectedSlug((prev) =>
            mapped.some((c) => c.slug === prev) ? prev : mapped[0].slug
          );
          setGrantCourseSlug((prev) =>
            mapped.some((c) => c.slug === prev) ? prev : mapped[0].slug
          );
        } else {
          setSelectedSlug('');
          setGrantCourseSlug('');
        }
      })
      .catch(() => {
        if (!cancelled) setCoursesLoadError('Unable to load courses right now.');
      });
    return () => {
      cancelled = true;
    };
  }, [unlocked, coursesRetryKey]);

  useEffect(() => {
    if (!unlocked) return;
    let cancelled = false;
    const loadNotesSnapshot = (attempt = 0) => {
      const initialNotesVer = notesMutationVersionRef.current;
      Promise.resolve().then(() => {
        if (!cancelled) setNotesLoadError('');
      });
      notesApi
        .list()
        .then((res) => {
          if (cancelled) return;
          if (initialNotesVer !== notesMutationVersionRef.current) {
            if (attempt < 2) {
              loadNotesSnapshot(attempt + 1);
            } else {
              setNotesLoadError('Notes changed while loading. Click Retry notes to refresh.');
            }
            return;
          }
          setNotesLoadError('');
          const grouped: Record<string, CourseNoteItem[]> = {};
          for (const n of res.notes ?? []) {
            const key = n.courseSlug.toLowerCase();
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(n);
          }
          setNotesBySlug(grouped);
        })
        .catch(() => {
          if (!cancelled) setNotesLoadError('Unable to load course notes right now.');
        });
    };
    loadNotesSnapshot();
    return () => {
      cancelled = true;
    };
  }, [unlocked, notesRetryKey]);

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
    const startMutVer = msgMutationVersionRef.current[slug] ?? 0;
    const startCountsVer = countsMutationVersionRef.current;
    Promise.resolve().then(() => {
      if (!cancelled) setThreadLoading(true);
    });
    Promise.allSettled([messagesApi.counts(), messagesApi.list(slug)])
      .then(([countsResult, threadResult]) => {
        if (cancelled) return;
        setThreadLoading(false);
        if (
          countsResult.status === 'fulfilled' &&
          countsMutationVersionRef.current === startCountsVer
        ) {
          setCountsBySlug(countsResult.value.countsBySlug ?? {});
        }
        if ((msgMutationVersionRef.current[slug] ?? 0) !== startMutVer) {
          setThreadRetryKey((k) => k + 1);
          return;
        }
        if (threadResult.status === 'fulfilled') {
          const mapped: CourseMessage[] = (threadResult.value.messages ?? []).map((m) => ({
            id: m.id,
            sender: m.sender,
            senderName: m.senderName,
            lessonTitle: m.lessonTitle,
            text: m.text,
            sentAt: new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }));
          setLoadedThread({ slug, list: mapped });
          setReplyError('');
        } else {
          setReplyError('Unable to load course messages right now.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [unlocked, selectedCourse, tab, threadRetryKey]);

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
    notesMutationVersionRef.current += 1;
    setUploadingSlugs((prev) => ({ ...prev, [courseSlug]: true }));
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
      notesMutationVersionRef.current += 1;
      setNoteTitleBySlug((prev) => ({ ...prev, [courseSlug]: '' }));
      setNotesBySlug((prev) => {
        const key = courseSlug.toLowerCase();
        const current = prev[key] ?? [];
        const existingIdx = current.findIndex((n) => n.id === uploadedRes.note.id);
        const next =
          existingIdx >= 0
            ? current.map((n, i) => (i === existingIdx ? uploadedRes.note : n))
            : [...current, uploadedRes.note];
        return { ...prev, [key]: next };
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
      setUploadingSlugs((prev) => ({ ...prev, [courseSlug]: false }));
    }
  }

  async function handleDeleteCoursePdf(courseSlug: string, note: CourseNoteItem) {
    setDeletingNoteId(note.id);
    notesMutationVersionRef.current += 1;
    try {
      await notesApi.delete(note.id);
      notesMutationVersionRef.current += 1;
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

  const effectiveGrantSlug =
    adminCourses.length === 0
      ? ''
      : adminCourses.some((c) => c.slug === grantCourseSlug)
        ? grantCourseSlug
        : adminCourses[0].slug;
  const activeGrantSlugRef = useRef(effectiveGrantSlug);
  const latestRosterReqRef = useRef(0);
  useEffect(() => {
    activeGrantSlugRef.current = effectiveGrantSlug;
    setEditingEmail(null);
    setEditingDate('');
    setRosterError('');
    setStudentsActionError('');
  }, [effectiveGrantSlug]);

  const refreshStudents = useCallback(
    async (slug: string) => {
      if (!unlocked || !slug || activeGrantSlugRef.current !== slug) return;
      const reqId = ++latestRosterReqRef.current;
      setStudentsLoading(true);
      setRosterError('');
      try {
        const res = await adminEnrollmentsApi.list(slug);
        if (reqId !== latestRosterReqRef.current || activeGrantSlugRef.current !== slug) return;
        setEnrolledStudents(res.enrollments ?? []);
        setRosterSlug(slug);
        setRosterError('');
      } catch {
        if (reqId === latestRosterReqRef.current && activeGrantSlugRef.current === slug) {
          setEnrolledStudents([]);
          setRosterSlug('');
          setRosterError('Unable to load enrolled students right now.');
        }
      } finally {
        if (reqId === latestRosterReqRef.current) {
          setStudentsLoading(false);
        }
      }
    },
    [unlocked]
  );

  useEffect(() => {
    if (tab !== 'students' || !unlocked || !effectiveGrantSlug) return;
    void refreshStudents(effectiveGrantSlug);
  }, [tab, unlocked, effectiveGrantSlug, refreshStudents]);

  useEffect(() => {
    if (tab !== 'overview' || !unlocked) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setAnalyticsError(false);
    });
    adminEnrollmentsApi
      .analytics(analyticsDays)
      .then((res) => {
        if (!cancelled) {
          setAnalytics(res);
          setAnalyticsError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAnalyticsError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab, unlocked, analyticsDays, analyticsRetryKey]);

  async function handleGrantSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveGrantSlug || granting) return;
    setGranting(true);
    setGrantStatus(null);
    try {
      await adminEnrollmentsApi.grant({
        email: grantEmail.trim(),
        fullName: grantName.trim() || undefined,
        courseSlug: effectiveGrantSlug,
        days: grantExpiresAt ? undefined : Number(grantDays) || 30,
        expiresAt: grantExpiresAt ? new Date(`${grantExpiresAt}T23:59:59Z`).toISOString() : undefined,
      });
      setGrantStatus({ ok: true, text: `Access granted to ${grantEmail.trim()} for ${effectiveGrantSlug}.` });
      setGrantEmail('');
      setGrantName('');
      setGrantExpiresAt('');
      await refreshStudents(effectiveGrantSlug);
    } catch (err) {
      setGrantStatus({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Unable to grant access right now.',
      });
    } finally {
      setGranting(false);
    }
  }

  async function handleCsvImport() {
    if (!effectiveGrantSlug || importingCsv) return;
    const rows = parseStudentsCsv(csvText);
    if (rows.length === 0) {
      setCsvStatus({ ok: false, text: 'Paste or upload a valid WordPress Students CSV first.' });
      return;
    }
    setImportingCsv(true);
    setCsvStatus(null);
    try {
      const res = await adminEnrollmentsApi.importRows({
        defaultCourseSlug: effectiveGrantSlug,
        days: Number(csvDays) || 30,
        rows,
      });
      setCsvStatus({
        ok: true,
        text: `Imported ${res.imported} enrolled student(s)${res.skipped > 0 ? ` · skipped ${res.skipped} without course/invalid` : ''}.`,
      });
      setCsvText('');
      await refreshStudents(effectiveGrantSlug);
    } catch (err) {
      setCsvStatus({
        ok: false,
        text: err instanceof ApiError ? err.message : 'CSV import failed.',
      });
    } finally {
      setImportingCsv(false);
    }
  }

  async function handleRevokeStudent(email: string) {
    if (!effectiveGrantSlug || revokingEmail) return;
    setRevokingEmail(email);
    setStudentsActionError('');
    try {
      await adminEnrollmentsApi.revoke({ email, courseSlug: effectiveGrantSlug });
      await refreshStudents(effectiveGrantSlug);
    } catch (err) {
      setStudentsActionError(
        err instanceof ApiError ? err.message : 'Unable to revoke student access.'
      );
    } finally {
      setRevokingEmail(null);
    }
  }

  async function handleExtendStudent(st: AdminEnrollmentItem, addDays: number) {
    if (!effectiveGrantSlug || updatingEmail) return;
    setUpdatingEmail(st.email);
    setStudentsActionError('');
    try {
      const baseMs =
        st.active && st.currentPeriodEnd
          ? Math.max(Date.parse(st.currentPeriodEnd), Date.now())
          : Date.now();
      const nextEnd = new Date(baseMs + addDays * 24 * 60 * 60 * 1000);
      await adminEnrollmentsApi.grant({
        email: st.email,
        fullName: st.fullName,
        courseSlug: effectiveGrantSlug,
        expiresAt: nextEnd.toISOString(),
      });
      await refreshStudents(effectiveGrantSlug);
    } catch (err) {
      setStudentsActionError(
        err instanceof ApiError ? err.message : 'Unable to extend student access.'
      );
    } finally {
      setUpdatingEmail(null);
    }
  }

  async function handleSaveStudentDate(st: AdminEnrollmentItem) {
    if (!effectiveGrantSlug || !editingDate || updatingEmail) return;
    const submittedEmail = st.email;
    const submittedDate = editingDate;
    const submittedRev = editRevRef.current;
    setUpdatingEmail(submittedEmail);
    setStudentsActionError('');
    try {
      await adminEnrollmentsApi.grant({
        email: submittedEmail,
        fullName: st.fullName,
        courseSlug: effectiveGrantSlug,
        expiresAt: new Date(`${submittedDate}T23:59:59Z`).toISOString(),
      });
      if (editRevRef.current === submittedRev) {
        setEditingEmail((curr) => (curr === submittedEmail ? null : curr));
        setEditingDate((curr) => (curr === submittedDate ? '' : curr));
      }
      await refreshStudents(effectiveGrantSlug);
    } catch (err) {
      setStudentsActionError(
        err instanceof ApiError ? err.message : 'Unable to update expiry date.'
      );
    } finally {
      setUpdatingEmail(null);
    }
  }

  async function handleLock() {
    setAuthError('');
    setSignOutError('');
    try {
      await authApi.logout();
      sessionGenRef.current += 1;
      setAdminUser(null);
      setPassInput('');
    } catch {
      setSignOutError('Unable to sign out right now. Please try again.');
    }
  }

  async function verifyAdminSession(): Promise<boolean> {
    const gen = sessionGenRef.current;
    try {
      const res = await authApi.me();
      if (gen !== sessionGenRef.current) return false;
      if (res.user.role === 'admin') {
        setAdminUser(res.user);
        return true;
      }
      setAdminUser(null);
      return false;
    } catch {
      if (gen === sessionGenRef.current) {
        setAdminUser(null);
      }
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
      msgMutationVersionRef.current[targetSlug] =
        (msgMutationVersionRef.current[targetSlug] ?? 0) + 1;
      countsMutationVersionRef.current += 1;
      setReplyError('');
      setDraftsBySlug((prev) =>
        prev[targetSlug] === submittedText ? { ...prev, [targetSlug]: '' } : prev
      );
      const countsVer = countsMutationVersionRef.current;
      messagesApi
        .counts()
        .then((countsRes) => {
          if (countsMutationVersionRef.current === countsVer) {
            setCountsBySlug(countsRes.countsBySlug ?? {});
          }
        })
        .catch(() => {});
      if (selectedSlugRef.current === targetSlug) {
        if (loadedThreadRef.current && loadedThreadRef.current.slug === targetSlug) {
          setLoadedThread((prev) => {
            if (!prev || prev.slug !== targetSlug) return prev;
            if (prev.list.some((item) => item.id === nextItem.id)) return prev;
            return { slug: targetSlug, list: [...prev.list, nextItem] };
          });
        } else {
          const fetchVer = msgMutationVersionRef.current[targetSlug] ?? 0;
          messagesApi
            .list(targetSlug)
            .then((listRes) => {
              if (
                selectedSlugRef.current !== targetSlug ||
                (msgMutationVersionRef.current[targetSlug] ?? 0) !== fetchVer
              ) {
                return;
              }
              const mapped: CourseMessage[] = (listRes.messages ?? []).map((m) => ({
                id: m.id,
                sender: m.sender,
                senderName: m.senderName,
                lessonTitle: m.lessonTitle,
                text: m.text,
                sentAt: new Date(m.sentAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              }));
              setLoadedThread({ slug: targetSlug, list: mapped });
            })
            .catch(() => {});
        }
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
      msgMutationVersionRef.current[targetSlug] =
        (msgMutationVersionRef.current[targetSlug] ?? 0) + 1;
      countsMutationVersionRef.current += 1;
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
      msgMutationVersionRef.current[targetSlug] =
        (msgMutationVersionRef.current[targetSlug] ?? 0) + 1;
      countsMutationVersionRef.current += 1;
      const countsVer = countsMutationVersionRef.current;
      setReplyError('');
      messagesApi
        .counts()
        .then((countsRes) => {
          if (countsMutationVersionRef.current === countsVer) {
            setCountsBySlug(countsRes.countsBySlug ?? {});
          }
        })
        .catch(() => {});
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
            type="submit"
            variant="accent"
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
                  label="Students"
                  active={tab === 'students'}
                  icon={<Users className="h-5 w-5" />}
                  onClick={() => setTab('students')}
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

        {coursesLoadError || notesLoadError ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">
            <span>{coursesLoadError || notesLoadError}</span>
            <div className="flex items-center gap-2">
              {coursesLoadError ? (
                <button
                  type="button"
                  onClick={() => setCoursesRetryKey((k) => k + 1)}
                  className="cursor-pointer rounded border border-red-400/40 px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/20"
                >
                  Retry courses
                </button>
              ) : null}
              {notesLoadError ? (
                <button
                  type="button"
                  onClick={() => setNotesRetryKey((k) => k + 1)}
                  className="cursor-pointer rounded border border-red-400/40 px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/20"
                >
                  Retry notes
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === 'overview' ? (() => {
          const series = analytics?.series ?? [];
          const values = series.map((pt) => (chartMetric === 'revenue' ? pt.revenueInr : pt.enrollments));
          const maxVal = Math.max(1, ...values);
          const svgW = 720;
          const svgH = 200;
          const padX = 20;
          const padY = 18;
          const innerW = svgW - padX * 2;
          const innerH = svgH - padY * 2;
          const points = series.map((pt, i) => {
            const x = series.length > 1 ? padX + (i / (series.length - 1)) * innerW : padX + innerW / 2;
            const val = chartMetric === 'revenue' ? pt.revenueInr : pt.enrollments;
            const y = padY + innerH - (val / maxVal) * innerH;
            return { ...pt, x, y, val };
          });
          const polylinePts = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
          const breakdownRows = (analytics?.recentEnrollments ?? []).filter((r) =>
            selectedChartDate ? r.date === selectedChartDate : true
          );

          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-4">
                  <span className="text-xs font-medium text-[var(--color-muted)]">Active students</span>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
                    {analytics ? analytics.activeEnrollments : '—'}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    {analytics ? `of ${analytics.totalEnrollments} total enrollments` : 'Loading Neon records'}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-4">
                  <span className="text-xs font-medium text-[var(--color-muted)]">
                    Sales ({analyticsDays}d)
                  </span>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
                    {analytics ? `₹${analytics.windowRevenueInr.toLocaleString('en-IN')}` : '—'}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    {analytics ? `${analytics.paidOrdersCount} paid online orders` : 'Razorpay verified'}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-4">
                  <span className="text-xs font-medium text-[var(--color-muted)]">Course price &amp; lectures</span>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
                    {primaryCourse ? `₹${primaryCourse.price}` : '—'}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    {totalLectures} lectures · {primaryCourse?.name ?? 'No active courses'}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-4">
                  <span className="text-xs font-medium text-[var(--color-muted)]">Course messages</span>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
                    {totalMessages}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    across {adminCourses.length} {adminCourses.length === 1 ? 'course' : 'courses'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-rule)] pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--color-ink)]">
                      {chartMetric === 'revenue' ? 'Revenue over time' : 'Enrollments over time'}
                    </h2>
                    <p className="text-xs text-[var(--color-muted)]">
                      Click any point on the chart to filter the breakdown table by date.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setChartMetric('enrollments')}
                        className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                          chartMetric === 'enrollments'
                            ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                            : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        Enrollments
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartMetric('revenue')}
                        className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                          chartMetric === 'revenue'
                            ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                            : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        Revenue (₹)
                      </button>
                    </div>
                    <div className="inline-flex rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] p-0.5 text-xs tabular-nums">
                      {([7, 14, 30] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            if (d === analyticsDays) {
                              setAnalyticsRetryKey((k) => k + 1);
                              return;
                            }
                            setAnalyticsDays(d);
                            setAnalytics(null);
                            setSelectedChartDate(null);
                          }}
                          className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                            analyticsDays === d
                              ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                              : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {analyticsError ? (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2">
                    <p className="text-xs font-medium text-red-500">
                      Unable to load analytics right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAnalyticsRetryKey((k) => k + 1)}
                      className="button button-outline !min-h-0 !px-3 !py-1 text-xs"
                    >
                      Retry
                    </button>
                  </div>
                ) : null}
                {points.length > 0 ? (
                  <div className="mt-4">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="h-52 w-full overflow-visible"
                      role="img"
                      aria-label="Enrollments and sales line chart"
                    >
                      {[0, 0.5, 1].map((t) => {
                        const y = padY + innerH * t;
                        const labelVal = Math.round(maxVal * (1 - t));
                        return (
                          <g key={t}>
                            <line
                              x1={padX}
                              y1={y}
                              x2={svgW - padX}
                              y2={y}
                              stroke="var(--color-rule)"
                              strokeWidth="1"
                            />
                            <text
                              x={0}
                              y={y + 3}
                              fill="var(--color-muted)"
                              fontSize="10"
                              className="tabular-nums"
                            >
                              {chartMetric === 'revenue' ? `₹${labelVal}` : labelVal}
                            </text>
                          </g>
                        );
                      })}
                      <polyline
                        fill="none"
                        stroke="var(--color-accent)"
                        strokeWidth="2.25"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={polylinePts}
                      />
                      {points.map((pt) => {
                        const isSelected = selectedChartDate === pt.date;
                        return (
                          <g key={pt.date}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isSelected ? 5.5 : pt.val > 0 ? 3.5 : 2.5}
                              fill={isSelected ? 'var(--color-ink)' : 'var(--color-accent)'}
                              stroke="var(--color-surface-card)"
                              strokeWidth="1.5"
                              tabIndex={0}
                              role="button"
                              aria-label={`Filter ${pt.date}: ${pt.enrollments} enrollments, ₹${pt.revenueInr}`}
                              aria-pressed={isSelected}
                              className="cursor-pointer focus:outline-none focus-visible:stroke-[var(--color-ink)] focus-visible:stroke-[3px]"
                              onClick={() =>
                                setSelectedChartDate((prev) => (prev === pt.date ? null : pt.date))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedChartDate((prev) => (prev === pt.date ? null : pt.date));
                                }
                              }}
                            >
                              <title>
                                {pt.date}: {pt.enrollments} enrollments · ₹{pt.revenueInr}
                              </title>
                            </circle>
                          </g>
                        );
                      })}
                    </svg>
                    <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-[var(--color-muted)]">
                      <span>{points[0]?.date}</span>
                      <span>{points[Math.floor(points.length / 2)]?.date}</span>
                      <span>{points[points.length - 1]?.date}</span>
                    </div>
                  </div>
                ) : analyticsError ? (
                  <div className="py-10 text-center">
                    <p className="text-xs font-medium text-red-500" role="alert">
                      Unable to load analytics right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAnalyticsRetryKey((k) => k + 1)}
                      className="button button-outline mt-3 !min-h-0 !px-3 !py-1.5 text-xs"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <p className="py-10 text-center text-xs text-[var(--color-muted)]">
                    Loading analytics chart...
                  </p>
                )}
              </div>

              <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
                <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--color-ink)]">
                        {selectedChartDate
                          ? `Breakdown for ${selectedChartDate}`
                          : 'Recent enrollment breakdown'}
                      </h2>
                      <p className="text-xs text-[var(--color-muted)]">
                        {breakdownRows.length} {breakdownRows.length === 1 ? 'record' : 'records'}
                      </p>
                    </div>
                    {selectedChartDate ? (
                      <button
                        type="button"
                        onClick={() => setSelectedChartDate(null)}
                        className="cursor-pointer text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
                      >
                        Show all dates
                      </button>
                    ) : null}
                  </div>
                  {breakdownRows.length === 0 ? (
                    <p className="py-6 text-xs text-[var(--color-muted)]">
                      No enrollments recorded{selectedChartDate ? ` on ${selectedChartDate}` : ''}.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--color-rule)] text-[var(--color-muted)]">
                            <th className="py-2 pr-3 font-medium">Student</th>
                            <th className="py-2 pr-3 font-medium">Email</th>
                            <th className="py-2 pr-3 font-medium">Date</th>
                            <th className="py-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {breakdownRows.slice(0, 12).map((row) => (
                            <tr key={row.id} className="border-b border-[var(--color-rule)]/60">
                              <td className="py-2 pr-3 font-medium text-[var(--color-ink)]">{row.fullName}</td>
                              <td className="py-2 pr-3 text-[var(--color-muted)]">{row.email}</td>
                              <td className="py-2 pr-3 tabular-nums text-[var(--color-muted)]">{row.date}</td>
                              <td className="py-2">
                                <span className={row.active ? 'font-medium text-emerald-500' : 'text-red-500'}>
                                  {row.active ? 'Active' : 'Expired'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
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
                  <button
                    type="button"
                    onClick={() => setTab('students')}
                    className="adm-item-card w-full text-left"
                  >
                    <span className="adm-tag is-dark">Students</span>
                    <strong>Manage Access &amp; CSV</strong>
                    <p>Grant 30-day access, edit expiry dates, or import WordPress CSV.</p>
                  </button>
                  <Link href={primaryCourse ? `/courses/${primaryCourse.slug}` : '/courses'} className="adm-item-card">
                    <span className="adm-tag is-red">Public</span>
                    <strong>{primaryCourse ? `${primaryCourse.name} Page` : 'All Courses Page'}</strong>
                    <p>View public pricing, syllabus &amp; Razorpay checkout.</p>
                  </Link>
                </div>
              </div>
            </div>
          );
        })() : null}

        {tab === 'courses' ? (
          <div className="adm-list-grid">
            {adminCourses.map((s) => {
              const raw = backendCourses.find((c) => c.slug === s.slug);
              const count = raw?.lessonsCount ?? s.modules.length;
              const uploadState = uploadStatusBySlug[s.slug];
              const isUploading = Boolean(uploadingSlugs[s.slug]);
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

        {tab === 'students' ? (
          <div className="space-y-6">
            <div className="adm-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="adm-card-label">Course Admissions</span>
                  <h2 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">
                    Enroll Button (ON / OFF)
                  </h2>
                  <p className="text-xs text-[var(--color-muted)]">
                    Turn enrollment OFF to pause new purchases on a course page. Students who already purchased keep full access in their account.
                  </p>
                </div>
              </div>
              {enrollToggleError ? (
                <p className="portal-error" role="alert">
                  {enrollToggleError}
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {backendCourses.map((course) => {
                  const isEnabled = course.enrollEnabled !== false;
                  const busy = Boolean(togglingEnrollSlugs[course.slug]);
                  return (
                    <div
                      key={course.slug}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                          {course.title}
                        </p>
                        <p className="text-xs text-[var(--color-muted)]">
                          {isEnabled ? 'Enroll button is ON (open)' : 'Enroll button is OFF (closed)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isEnabled}
                        aria-label={`Toggle enrollment for ${course.title}`}
                        disabled={busy}
                        onClick={async () => {
                          const next = !isEnabled;
                          const seq = (enrollToggleSeqRef.current[course.slug] ?? 0) + 1;
                          enrollToggleSeqRef.current[course.slug] = seq;
                          setEnrollToggleError('');
                          setTogglingEnrollSlugs((prev) => ({ ...prev, [course.slug]: true }));
                          try {
                            const res = await adminEnrollmentsApi.setEnrollStatus({
                              courseSlug: course.slug,
                              enrollEnabled: next
                            });
                            if (enrollToggleSeqRef.current[course.slug] !== seq) return;
                            setBackendCourses((prev) =>
                              prev.map((c) =>
                                c.slug === course.slug ? { ...c, enrollEnabled: res.enrollEnabled } : c
                              )
                            );
                          } catch (err) {
                            if (enrollToggleSeqRef.current[course.slug] !== seq) return;
                            setEnrollToggleError(
                              err instanceof ApiError && err.status === 404
                                ? 'Enroll toggle endpoint not found on backend — redeploy backend (dev-backend) to enable it.'
                                : err instanceof ApiError
                                  ? err.message
                                  : 'Could not update enrollment status.'
                            );
                          } finally {
                            setTogglingEnrollSlugs((prev) => {
                              const copy = { ...prev };
                              delete copy[course.slug];
                              return copy;
                            });
                          }
                        }}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                          isEnabled
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                            : 'border-red-500/40 bg-red-500/15 text-red-400 hover:bg-red-500/25'
                        }`}
                      >
                        <span
                          className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                            isEnabled ? 'bg-emerald-500/40' : 'bg-red-500/30'
                          }`}
                        >
                          <motion.span
                            layout
                            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                            className={`inline-block h-3 w-3 rounded-full ${
                              isEnabled ? 'ml-3.5 bg-emerald-400' : 'ml-0.5 bg-red-400'
                            }`}
                          />
                        </span>
                        <span>{busy ? 'Saving…' : isEnabled ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleGrantSubmit} className="adm-card space-y-4">
                <div>
                  <span className="adm-card-label">Manual Payment / Offline Access</span>
                  <h2 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">Grant Student Access</h2>
                  <p className="text-xs text-[var(--color-muted)]">
                    Works even if the student hasn&apos;t signed in yet—once they log in with Google or OTP, access is ready.
                  </p>
                </div>
                <div className="space-y-3">
                  <input
                    type="email"
                    required
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                    placeholder="Student email (e.g. student@gmail.com)"
                    className="h-10 w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"
                  />
                  <input
                    type="text"
                    value={grantName}
                    onChange={(e) => setGrantName(e.target.value)}
                    placeholder="Full name (optional)"
                    className="h-10 w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <select
                      value={effectiveGrantSlug}
                      onChange={(e) => setGrantCourseSlug(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"
                    >
                      {adminCourses.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={grantDays}
                      onChange={(e) => setGrantDays(e.target.value)}
                      disabled={Boolean(grantExpiresAt)}
                      placeholder="Days (e.g. 30)"
                      className="h-10 w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)] disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--color-muted)]">
                      Or set exact expiry date (optional, overrides days)
                    </label>
                    <input
                      type="date"
                      value={grantExpiresAt}
                      onChange={(e) => setGrantExpiresAt(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"
                    />
                  </div>
                </div>
                {grantStatus ? (
                  <p className={`text-xs font-medium ${grantStatus.ok ? 'text-emerald-500' : 'text-red-500'}`} role="status">
                    {grantStatus.text}
                  </p>
                ) : null}
                <button type="submit" disabled={granting} className="button button-red">
                  {granting ? 'Granting...' : 'Grant Access'}
                </button>
              </form>

              <div className="adm-card space-y-4">
                <div>
                  <span className="adm-card-label">Bulk Migration</span>
                  <h2 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">Import WordPress Students CSV</h2>
                  <p className="text-xs text-[var(--color-muted)]">
                    Upload the CSV exported from MasterStudy → Students. Rows with empty <code>course_ids</code> are skipped automatically.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="button button-outline cursor-pointer !min-h-0 !px-3 !py-2 text-xs">
                    <Upload size={14} aria-hidden="true" />
                    <span>Upload CSV File</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        void file.text().then((txt) => setCsvText(txt));
                      }}
                    />
                  </label>
                  <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                    <span>Duration (days):</span>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={csvDays}
                      onChange={(e) => setCsvDays(e.target.value)}
                      className="h-9 w-20 rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-2 text-sm text-[var(--color-ink)]"
                    />
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Paste CSV rows here (email,first_name,last_name,course_ids,course_titles)..."
                  className="w-full rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] p-2.5 font-mono text-xs text-[var(--color-ink)]"
                />
                {csvStatus ? (
                  <p className={`text-xs font-medium ${csvStatus.ok ? 'text-emerald-500' : 'text-red-500'}`} role="status">
                    {csvStatus.text}
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={importingCsv || !csvText.trim() || !effectiveGrantSlug}
                  onClick={() => void handleCsvImport()}
                  className="button button-red disabled:opacity-50"
                >
                  {importingCsv ? 'Importing...' : 'Import Enrolled Students'}
                </button>
              </div>
            </div>

            <div className="adm-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="adm-card-label">Enrolled Students</span>
                  <h2 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">
                    Active &amp; Past Enrollments ({enrolledStudents.length})
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search email or name..."
                    className="h-9 w-52 rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 text-xs text-[var(--color-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => void refreshStudents(effectiveGrantSlug)}
                    className="button button-outline !min-h-0 !px-3 !py-1.5 text-xs"
                  >
                    Refresh
                  </button>
                </div>
              </div>
              {rosterError ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2">
                  <p className="text-xs font-medium text-red-500" role="alert">
                    {rosterError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshStudents(effectiveGrantSlug)}
                    className="button button-outline !min-h-0 !px-3 !py-1 text-xs"
                  >
                    Refresh
                  </button>
                </div>
              ) : null}
              {studentsActionError ? (
                <p className="text-xs font-medium text-red-500" role="alert">
                  {studentsActionError}
                </p>
              ) : null}
              {studentsLoading ? (
                <p className="text-xs text-[var(--color-muted)]">Loading students...</p>
              ) : rosterError ? null : enrolledStudents.length === 0 ? (
                <p className="text-xs text-[var(--color-muted)]">No enrolled students found for this course yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-rule)] text-[var(--color-muted)]">
                        <th className="py-2 pr-4 font-medium">Student</th>
                        <th className="py-2 pr-4 font-medium">Email</th>
                        <th className="py-2 pr-4 font-medium">Status</th>
                        <th className="py-2 pr-4 font-medium">Expires</th>
                        <th className="py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrolledStudents
                        .filter((st) => {
                          const q = studentSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            st.email.toLowerCase().includes(q) ||
                            st.fullName.toLowerCase().includes(q)
                          );
                        })
                        .map((st) => {
                          const isEditing = editingEmail === st.email;
                          const isBusy =
                            rosterSlug !== effectiveGrantSlug ||
                            updatingEmail === st.email ||
                            revokingEmail === st.email;
                          return (
                            <tr key={st.id} className="border-b border-[var(--color-rule)]/60">
                              <td className="py-2 pr-4 font-medium text-[var(--color-ink)]">{st.fullName}</td>
                              <td className="py-2 pr-4 text-[var(--color-muted)]">{st.email}</td>
                              <td className="py-2 pr-4">
                                <span className={st.active ? 'font-semibold text-emerald-500' : 'text-red-500'}>
                                  {st.active ? `Active (${st.daysRemaining}d left)` : 'Expired / Revoked'}
                                </span>
                              </td>
                              <td className="py-2 pr-4 tabular-nums text-[var(--color-muted)]">
                                {isEditing ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="date"
                                      value={editingDate}
                                      onChange={(e) => {
                                        editRevRef.current += 1;
                                        setEditingDate(e.target.value);
                                      }}
                                      className="h-8 rounded border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-2 text-xs text-[var(--color-ink)]"
                                    />
                                    <button
                                      type="button"
                                      disabled={isBusy || !editingDate}
                                      onClick={() => void handleSaveStudentDate(st)}
                                      className="cursor-pointer rounded bg-[var(--color-accent)] px-2 py-1 text-[11px] font-semibold text-[var(--color-accent-ink)] disabled:opacity-50"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        editRevRef.current += 1;
                                        setEditingEmail(null);
                                        setEditingDate('');
                                      }}
                                      className="cursor-pointer text-[11px] text-[var(--color-muted)] hover:underline"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : st.currentPeriodEnd ? (
                                  `${new Date(st.currentPeriodEnd).toLocaleDateString('en-GB', {
                                    timeZone: 'UTC',
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })} UTC`
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-2 text-right">
                                <div className="inline-flex items-center gap-2.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleExtendStudent(st, 30)}
                                    className="cursor-pointer font-medium text-emerald-500 hover:underline disabled:opacity-50"
                                  >
                                    +30d
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      editRevRef.current += 1;
                                      setEditingEmail(st.email);
                                      setEditingDate(
                                        st.currentPeriodEnd
                                          ? new Date(st.currentPeriodEnd).toISOString().slice(0, 10)
                                          : new Date().toISOString().slice(0, 10)
                                      );
                                    }}
                                    className="cursor-pointer font-medium text-[var(--color-ink)] hover:underline disabled:opacity-50"
                                  >
                                    Edit Date
                                  </button>
                                  {st.active ? (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleRevokeStudent(st.email)}
                                      className="cursor-pointer font-medium text-red-500 hover:underline disabled:opacity-50"
                                    >
                                      {revokingEmail === st.email ? '...' : 'Revoke'}
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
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
              <div className="flex flex-col">
                {!isThreadReady && replyError && !threadLoading ? (
                  <div className="flex items-center justify-between gap-3 border-b border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">
                    <span>{replyError}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyError('');
                        setThreadRetryKey((k) => k + 1);
                      }}
                      className="shrink-0 cursor-pointer rounded border border-red-400/40 px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/20"
                    >
                      Retry
                    </button>
                  </div>
                ) : null}
                <CourseChatPanel
                  key={selectedCourse.slug}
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
                  disabled={!isThreadReady || threadLoading}
                  loading={threadLoading}
                  error={replyError}
                  heightClassName="h-[560px] rounded-none border-0"
                />
              </div>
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
