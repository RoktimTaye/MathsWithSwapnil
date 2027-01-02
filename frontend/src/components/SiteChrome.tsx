'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { AnimatePresence, motion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { FaroInit } from '@/components/FaroInit';
import { Header } from '@/components/Header';
import { LoaderThree } from '@/components/ui/loader';

gsap.registerPlugin(ScrollTrigger);

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '';
  const [showSplash, setShowSplash] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
      if (!window.location.hash) {
        window.scrollTo(0, 0);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const onTick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  const isStandalone =
    pathname === '/login' ||
    pathname.startsWith('/admin');

  return (
    <>
      <FaroInit />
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
