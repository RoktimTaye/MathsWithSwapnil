'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { subjects } from '@/content/site';

export function LoginPortal() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [signedInUser, setSignedInUser] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const isEmailValid =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) &&
      (emailRef.current?.checkValidity() ?? true);

    if (!isEmailValid) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError('');
    const fallbackName = trimmedEmail.split('@')[0];
    setSignedInUser(mode === 'signup' ? name.trim() || fallbackName : fallbackName);
  }

  if (signedInUser) {
    return (
      <div className="portal-dashboard" data-motion>
        <div className="portal-dash-head">
          <div>
            <p className="portal-dash-eyebrow">Student Workspace Preview</p>
            <h1>
              Welcome back, <span className="italic-accent">{signedInUser}.</span>
            </h1>
            <p className="portal-dash-sub">
              Your courses, recorded revision modules, and exam practice tracks are ready below.
            </p>
          </div>
          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              setSignedInUser(null);
              setName('');
              setEmail('');
              setPassword('');
            }}
          >
            Sign out
          </button>
        </div>

        <div className="portal-track-grid">
          {subjects.map((subject) => (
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

      <div className="portal-card">
        <div className="portal-tabs" role="tablist" aria-label="Account mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={mode === 'signin' ? 'is-active' : ''}
            onClick={() => { setMode('signin'); setError(''); }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'is-active' : ''}
            onClick={() => { setMode('signup'); setError(''); }}
          >
            Create account
          </button>
        </div>

        <form className="portal-form" onSubmit={handleSubmit} noValidate>
          {mode === 'signup' ? (
            <label className="portal-field">
              <span>Full name</span>
              <input
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          ) : null}

          <label className="portal-field">
            <span>Email address</span>
            <input
              ref={emailRef}
              type="email"
              autoComplete="email"
              placeholder="student@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="portal-field">
            <span>Password</span>
            <div className="portal-pass-wrap">
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="portal-toggle-pass"
                onClick={() => setShowPass(!showPass)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          {error ? <p className="portal-error" role="alert">{error}</p> : null}

          <button type="submit" className="button button-red portal-submit">
            {mode === 'signin' ? 'Open student workspace' : 'Create preview account'}
          </button>

          <p className="portal-note">
            Local preview portal. Enter any email and 6+ character password to explore the student dashboard inside this site, or{' '}
            <Link href="/learn/adre" className="underline">open ADRE Maths Player directly</Link>.
          </p>
        </form>
      </div>
    </div>
  );
}
