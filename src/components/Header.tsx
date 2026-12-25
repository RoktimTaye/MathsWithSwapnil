'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { navigation, site } from '@/content/site';

function PhoneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function ArrowUpRight() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    menuRef.current?.querySelector<HTMLElement>('a')?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
      if (e.key !== 'Tab' || !menuRef.current) return;
      const items = Array.from(menuRef.current.querySelectorAll<HTMLElement>('a, button'));
      const current = items.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && current === 0) {
        e.preventDefault();
        items.at(-1)?.focus();
      }
      if (!e.shiftKey && current === items.length - 1) {
        e.preventDefault();
        items[0]?.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container header-inner">
          <Link className="brand" href="/#top" aria-label="Maths With Swapnil, back to top">
            <Image src="/images/mws-logo.png" alt="Maths With Swapnil" width={128} height={51} priority />
          </Link>

          <nav className="desktop-nav-pill" aria-label="Primary navigation">
            <Link href="/" className={`nav-link${pathname === '/' ? ' is-active' : ''}`} aria-current={pathname === '/' ? 'page' : undefined}>
              Home
            </Link>
            {navigation.slice(0, 4).map(({ label, href }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link key={href} href={href} className={`nav-link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="header-controls">
            <AnimatedThemeToggler />
            <Link className="header-call-pill" href="/contact" aria-label="Contact">
              <PhoneIcon />
              <span>Contact</span>
            </Link>
            <Link className="header-signin" href={site.dashboard}>
              Start Learning
            </Link>
            <button
              className="menu-toggle"
              ref={triggerRef}
              type="button"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-controls="site-menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <span className="menu-toggle-icon" aria-hidden="true">
                <b />
                <b />
              </span>
            </button>
          </div>
        </div>
        <div className="scroll-progress" aria-hidden="true" data-scroll-progress />
      </header>

      <div id="site-menu" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Main menu" hidden={!open} ref={menuRef}>
        <div className="menu-top">
          <span className="menu-brand-label">Maths With Swapnil</span>
          <button type="button" onClick={() => { setOpen(false); triggerRef.current?.focus(); }}>
            <span>Close</span>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <nav aria-label="Mobile navigation">
          <Link href="/" onClick={() => setOpen(false)}>
            <span>Home</span>
            <small className="num">01</small>
          </Link>
          {navigation.map(({ label, href }, index) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}>
              <span>{label}</span>
              <small className="num">0{index + 2}</small>
            </Link>
          ))}
        </nav>
        <div className="menu-bottom">
          <Link href={site.dashboard} onClick={() => setOpen(false)}>
            <span>Student login</span>
            <ArrowUpRight />
          </Link>
          <Link href={site.catalogue} onClick={() => setOpen(false)}>
            <span>Course catalogue</span>
            <ArrowUpRight />
          </Link>
        </div>
      </div>
    </>
  );
}
