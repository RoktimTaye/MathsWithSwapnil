'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { faqItems } from '@/content/site';

const CIRCLE_PALETTE = [
  { bg: '#f46b78', blob: '#f99ca5' },
  { bg: '#ffb463', blob: '#ffd099' },
  { bg: '#ff5b40', blob: '#ff8e7a' },
  { bg: '#cf5bb0', blob: '#e28dcb' },
  { bg: '#ff0000', blob: '#ff6666' },
  { bg: '#f59e0b', blob: '#fbbf24' }
] as const;

function FaqIllustration({ index }: { index: number }) {
  const variant = index % 6;

  if (variant === 0) {
    // Orbital geometry & stars
    return (
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-white" fill="none" aria-hidden="true">
        <circle cx="24" cy="28" r="1.6" fill="currentColor" opacity="0.85" />
        <circle cx="94" cy="30" r="1.6" fill="currentColor" opacity="0.85" />
        <circle cx="20" cy="82" r="1.4" fill="currentColor" opacity="0.7" />
        <circle cx="96" cy="86" r="1.6" fill="currentColor" opacity="0.8" />
        <ellipse cx="60" cy="60" rx="38" ry="15" transform="rotate(-22 60 60)" stroke="currentColor" strokeWidth="2.2" />
        <ellipse cx="60" cy="60" rx="38" ry="15" transform="rotate(28 60 60)" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="60" cy="60" r="8" fill="currentColor" />
      </svg>
    );
  }
  if (variant === 1) {
    // Video beam & screen
    return (
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-white" fill="none" aria-hidden="true">
        <circle cx="26" cy="26" r="1.5" fill="currentColor" opacity="0.8" />
        <circle cx="92" cy="24" r="1.5" fill="currentColor" opacity="0.8" />
        <rect x="24" y="34" width="72" height="48" rx="10" stroke="currentColor" strokeWidth="2.5" />
        <path d="M53 49l18 9-18 9V49z" fill="currentColor" />
        <path d="M44 92h32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 2) {
    // Rising graph & target
    return (
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-white" fill="none" aria-hidden="true">
        <path d="M26 86V30M26 86h66" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M34 74l18-18 14 10 22-28" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="88" cy="38" r="5" fill="currentColor" />
      </svg>
    );
  }
  if (variant === 3) {
    // Calculator emblem
    return (
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-white" fill="none" aria-hidden="true">
        <rect x="28" y="28" width="28" height="28" rx="6" fill="currentColor" />
        <path d="M35 42h14" stroke="#0d0d10" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="28" y="64" width="28" height="28" rx="6" fill="currentColor" />
        <path d="M35 78h14M42 71v14" stroke="#0d0d10" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="64" y="28" width="28" height="64" rx="6" fill="currentColor" />
        <path d="M71 54h14M71 66h14" stroke="#0d0d10" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 4) {
    // Chat spark
    return (
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-white" fill="none" aria-hidden="true">
        <path
          d="M28 40c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v28c0 6.6-5.4 12-12 12H54l-16 14V80h-2c-4.4 0-8-3.6-8-8V40z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M46 50h28M46 60h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  // Notebook & compass
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24 text-white" fill="none" aria-hidden="true">
      <rect x="32" y="24" width="56" height="72" rx="8" stroke="currentColor" strokeWidth="2.5" />
      <path d="M46 44h28M46 58h28M46 72h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Faq() {
  const [active, setActive] = useState<number | null>(0);
  const reduceMotion = useReducedMotion();

  return (
    <div className="flex w-full flex-col gap-0">
      {faqItems.map(({ q, a }, index) => {
        const isOpen = active === index;
        const palette = CIRCLE_PALETTE[index % CIRCLE_PALETTE.length];
        const panelId = `faq-answer-${index}`;

        return (
          <div key={q} className="flex items-start gap-0">
            <div
              className={`min-w-0 flex-1 border border-black/10 bg-[#f7f6f2] text-[#141416] transition-[border-radius] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                isOpen ? 'rounded-[28px]' : 'rounded-[34px] sm:rounded-[39px]'
              }`}
            >
              <h3 className="m-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setActive(isOpen ? null : index)}
                  className="flex min-h-[68px] w-full cursor-pointer items-center px-7 py-4 text-left sm:min-h-[78px] sm:px-9"
                >
                  <span className="font-[var(--font-display)] text-lg font-medium tracking-tight text-[#141416] sm:text-2xl">
                    {q}
                  </span>
                </button>
              </h3>

              <div
                id={panelId}
                aria-hidden={!isOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="grid items-center gap-6 px-7 pt-2 pb-8 sm:grid-cols-[152px_minmax(0,1fr)] sm:px-9 sm:pb-9">
                    <div
                      className={`mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-[#0d0d10] transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:h-36 sm:w-36 ${
                        isOpen ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
                      }`}
                    >
                      <FaqIllustration index={index} />
                    </div>

                    <p
                      className={`text-sm leading-relaxed text-[#4b5563] transition-[transform,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:text-base ${
                        isOpen ? 'translate-y-0 opacity-100 delay-75' : 'translate-y-2 opacity-0'
                      }`}
                    >
                      {a}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <motion.button
              type="button"
              aria-label={isOpen ? `Collapse: ${q}` : `Expand: ${q}`}
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setActive(isOpen ? null : index)}
              whileTap={reduceMotion ? undefined : { scale: 0.93 }}
              style={{ backgroundColor: palette.bg }}
              className="relative flex h-[68px] w-[68px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full text-[#141416] sm:h-[78px] sm:w-[78px]"
            >
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={
                  reduceMotion
                    ? { opacity: isOpen ? 1 : 0 }
                    : {
                        scale: isOpen ? 1.1 : 0,
                        opacity: isOpen ? 1 : 0,
                        borderRadius: isOpen
                          ? '44% 56% 52% 48% / 48% 44% 56% 52%'
                          : '50%'
                      }
                }
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                style={{ backgroundColor: palette.blob }}
                className="pointer-events-none absolute inset-0"
              />
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="relative z-10"
              >
                <path
                  d="M4 12H9.5M14.5 12H20"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <motion.path
                  d="M12 4V9.5M12 14.5V20"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  animate={{ opacity: isOpen ? 0 : 1, scaleY: isOpen ? 0 : 1 }}
                  transition={{ duration: 0.18 }}
                />
              </svg>
            </motion.button>
          </div>
        );
      })}
    </div>
  );
}
