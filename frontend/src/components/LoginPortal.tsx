'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthComponent } from '@/components/ui/sign-up';
import { subjects } from '@/content/site';
import { authApi, coursesApi, type AuthUser } from '@/lib/api';

function getSafeReturnTo(raw?: string): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

export function LoginPortal({ returnTo }: { returnTo?: string }) {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [enrolledSlugs, setEnrolledSlugs] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled) setUser(res.user);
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
    Promise.all(
      subjects.map(async (subject) => {
        try {
          const res = await coursesApi.getBySlug(subject.slug);
          return res.enrolled ? subject.slug : null;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (!cancelled) {
        setEnrolledSlugs(results.filter((slug): slug is string => slug !== null));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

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
    try {
      await authApi.logout();
    } catch {
      // Clear local UI state even if request fails
    }
    setUser(null);
    setEnrolledSlugs(null);
  }

  if (checkingSession) {
    return (
      <div className="portal-dashboard">
        <p className="portal-note">Checking your session…</p>
      </div>
    );
  }

  if (user) {
    const enrolledCourses = enrolledSlugs
      ? subjects.filter((subject) => enrolledSlugs.includes(subject.slug))
      : [];

    return (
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
            <button type="button" className="button button-outline" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>

        {enrolledSlugs === null ? (
          <p className="portal-note">Loading your enrolled courses…</p>
        ) : enrolledCourses.length > 0 ? (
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
        ) : (
          <div style={{ marginTop: '1.5rem' }}>
            <p className="portal-dash-sub" style={{ marginBottom: '1rem' }}>
              You haven&apos;t enrolled in any courses yet.
            </p>
            <Link href="/courses" className="button button-red">
              Browse Courses
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="portal-shell">
      <div className="portal-info">
        <span className="shery-bracket-tag">
          <span className="cb tl" aria-hidden="true" />
          <span className="cb tr" aria-hidden="true" />
          <span className="cb bl" aria-hidden="true" />
          <span className="cb br" aria-hidden="true" />
          STUDENT PORTAL
        </span>
        <h1>
          Continue your <span className="italic-accent">learning</span> journey.
        </h1>
        <p>
          Access your concept lectures, topic-wise practice sets, full-length mock tests, and doubt clearing notes inside this portal.
        </p>
        <ul className="portal-perks">
          <li>Live interactive class access &amp; schedules</li>
          <li>Recorded lectures for self-paced revision</li>
          <li>Exam-oriented ADRE &amp; Assam Govt practice sets</li>
        </ul>
      </div>

      <AuthComponent onLogin={handleLogin} onRegister={handleRegister} />
    </div>
  );
}
