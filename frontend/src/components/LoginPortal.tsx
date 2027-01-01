'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { LoaderThree } from '@/components/ui/loader';
import { AuthComponent } from '@/components/ui/sign-up';
import { SonarGrid } from '@/components/ui/sonar-grid';
import { subjects, type Subject } from '@/content/site';
import { authApi, API_URL, coursesApi, subscriptionApi, type AuthUser } from '@/lib/api';
import { mapBackendCourseToSubject } from '@/lib/courses';

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: 'Google sign-in is not configured on the backend yet.',
  google_cancelled: 'Google sign-in was cancelled. You can try again anytime.',
  google_state_mismatch: 'Your Google sign-in session expired. Please try again.',
  google_email_unverified: 'Your Google account email must be verified to sign in.',
  google_auth_failed: 'Google sign-in failed. Please try again.',
};

function getSafeReturnTo(raw?: string): string | null {
  if (!raw || typeof window === 'undefined') return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
  try {
    const parsed = new URL(raw, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (path.startsWith('//')) return null;
    return path;
  } catch {
    return null;
  }
}

export function LoginPortal({ returnTo }: { returnTo?: string }) {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [enrolledSlugs, setEnrolledSlugs] = useState<string[] | null>(null);
  const [availableCourses, setAvailableCourses] = useState<Subject[]>([...subjects]);
  const [enrollmentError, setEnrollmentError] = useState('');
  const [enrollmentRetryKey, setEnrollmentRetryKey] = useState(0);
  const [signOutError, setSignOutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [oauthError] = useState(() => {
    if (typeof window === 'undefined') return '';
    const code = new URLSearchParams(window.location.search).get('error') || '';
    return Object.hasOwn(GOOGLE_ERROR_MESSAGES, code) ? GOOGLE_ERROR_MESSAGES[code] : '';
  });

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (cancelled) return;
        setUser(res.user);
        const safeTarget = getSafeReturnTo(returnTo);
        if (safeTarget) {
          router.push(safeTarget);
          router.refresh();
        }
      })
      .catch(() => {
        // Not signed in or backend offline
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([coursesApi.list(), subscriptionApi.status()])
      .then(([coursesRes, subRes]) => {
        if (cancelled) return;
        const mapped = (coursesRes.courses ?? []).map((c, idx) =>
          mapBackendCourseToSubject(c, idx)
        );
        setAvailableCourses(mapped);
        const activeSlugs = (subRes.subscriptions ?? [])
          .filter((s) => s.active && s.courseSlug)
          .map((s) => s.courseSlug as string);
        setEnrolledSlugs(activeSlugs);
        setEnrollmentError('');
      })
      .catch(() => {
        if (cancelled) return;
        setEnrolledSlugs((prev) => prev ?? []);
        setEnrollmentError('Unable to verify your course enrollments right now.');
      });
    return () => {
      cancelled = true;
    };
  }, [user, enrollmentRetryKey]);

  async function handleLogin(payload: { email: string; password: string }) {
    const res = await authApi.login(payload);
    setUser(res.user);
    const safeTarget = getSafeReturnTo(returnTo);
    if (safeTarget) {
      router.push(safeTarget);
      router.refresh();
    }
  }

  async function handleRegister(payload: { fullName: string; email: string; password: string }) {
    const res = await authApi.register(payload);
    setUser(res.user);
    const safeTarget = getSafeReturnTo(returnTo);
    if (safeTarget) {
      router.push(safeTarget);
      router.refresh();
    }
  }

  async function handleSignOut() {
    setSignOutError('');
    setSigningOut(true);
    try {
      await authApi.logout();
      setUser(null);
      setEnrolledSlugs(null);
      setEnrollmentError('');
    } catch {
      setSignOutError('Unable to sign out right now. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <LoaderThree className="h-16 w-16" />
      </div>
    );
  }

  if (user) {
    const enrolledCourses = enrolledSlugs
      ? availableCourses.filter((subject) => enrolledSlugs.includes(subject.slug))
      : [];

    return (
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <AnimatedThemeToggler />
        </div>
        <div className="portal-dashboard" data-motion>
        <div className="portal-dash-head">
          <div>
            <p className="portal-dash-eyebrow">
              {user.role === 'admin' ? 'Admin Account' : 'Student Workspace'}
            </p>
            <h1>
              Welcome back, <span className="italic-accent">{user.fullName}.</span>
            </h1>
            <p className="portal-dash-sub">Signed in as {user.email}.</p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            {user.role === 'admin' ? (
              <Link href="/admin" className="button button-red">
                Admin Dashboard
              </Link>
            ) : null}
            <button
              type="button"
              className="button button-outline"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut ? 'Signing out…' : signOutError ? 'Retry sign out' : 'Sign out'}
            </button>
          </div>
        </div>

        {signOutError ? (
          <p className="portal-error" role="alert" style={{ marginBottom: '1rem' }}>
            {signOutError}
          </p>
        ) : null}

        {enrolledSlugs === null && !enrollmentError ? (
          <p className="portal-note">Loading your enrolled courses…</p>
        ) : (
          <>
            {enrollmentError ? (
              <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
                <p className="portal-error" role="alert" style={{ marginBottom: '0.75rem' }}>
                  {enrollmentError}
                </p>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => {
                    setEnrollmentError('');
                    setEnrollmentRetryKey((k) => k + 1);
                  }}
                >
                  Retry loading courses
                </button>
              </div>
            ) : null}

            {enrolledCourses.length > 0 ? (
              <div className="portal-track-grid">
                {enrolledCourses.map((subject) => (
                  <Link key={subject.slug} href={`/learn/${subject.slug}`} className="portal-track-card">
                    <div className="portal-track-top">
                      <span className="num">{subject.number}</span>
                      <span>{subject.format}</span>
                    </div>
                    <h2>{subject.name}</h2>
                    <p>{subject.detail}</p>
                    <span className="portal-track-link">Open course player</span>
                  </Link>
                ))}
              </div>
            ) : !enrollmentError ? (
              <div style={{ marginTop: '1.5rem' }}>
                <p className="portal-dash-sub" style={{ marginBottom: '1rem' }}>
                  You haven&apos;t enrolled in any courses yet.
                </p>
                <Link href="/courses" className="button button-red">
                  Browse Courses
                </Link>
              </div>
            ) : null}
          </>
        )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh w-full lg:grid-cols-[0.88fr_1.12fr]">
      <div className="relative hidden min-h-dvh overflow-hidden border-r border-white/10 bg-[#070709] lg:block">
        <SonarGrid
          className="flex h-full min-h-dvh w-full items-center justify-center p-12 text-[#ff0000]"
          spacing={22}
          dotRadius={1.3}
          baseOpacity={0.22}
          pingEvery={2.8}
          interactive={true}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(65%_55%_at_18%_28%,rgba(255,0,0,0.22),transparent_65%),radial-gradient(65%_55%_at_82%_85%,rgba(255,106,0,0.16),transparent_65%)]"
          />
          <div className="relative z-10 max-w-xs text-center">
            <Image
              src="/images/mws-mark.png"
              alt="Maths With Swapnil"
              width={68}
              height={68}
              className="mx-auto mb-6 h-16 w-16 object-contain"
            />
            <p className="text-xl font-semibold tracking-tight text-white">
              Master ADRE &amp; Competitive Maths with Swapnil.
            </p>
          </div>
        </SonarGrid>
      </div>

      <div className="flex min-h-dvh flex-col bg-[var(--color-paper)] px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <AnimatedThemeToggler />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-3 py-8">
          {oauthError ? (
            <p
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-xs font-medium text-red-600 dark:text-red-400"
              role="alert"
            >
              {oauthError}
            </p>
          ) : null}
          <AuthComponent
            onLogin={handleLogin}
            onRegister={handleRegister}
            onForgotPassword={async (email) => {
              await authApi.forgotPassword(email);
            }}
            onVerifyResetOtp={async (payload) => {
              await authApi.verifyResetOtp(payload);
            }}
            onResetPassword={async (payload) => {
              await authApi.resetPassword(payload);
            }}
            onGoogleAuth={() => {
              window.location.href = `${API_URL}/api/auth/google`;
            }}
          />
        </div>
      </div>
    </div>
  );
}
