'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { LoaderThree } from '@/components/ui/loader';

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '';
  const reduceMotion = useReducedMotion();
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
      if (!window.location.hash) {
        window.scrollTo(0, 0);
      }
    }
    const delay = reduceMotion ? 0 : 900;
    const timer = window.setTimeout(() => setShowSplash(false), delay);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  const isStandalone =
    pathname === '/login' ||
    pathname.startsWith('/admin');

  return (
    <>
      <AnimatePresence>
        {showSplash ? (
          <motion.div
            key="mws-initial-loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-[var(--color-paper)]"
            aria-hidden="true"
            suppressHydrationWarning
          >
            <LoaderThree className="h-16 w-16" />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {isStandalone ? (
        children
      ) : (
        <>
          <Header />
          {children}
          <Footer />
        </>
      )}
    </>
  );
}
