'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { MessageSquare, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CourseChatPanel } from '@/components/ui/CourseChatPanel';
import type { CourseMessage } from '@/lib/course-messenger';

type FloatingDoubtWidgetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseName: string;
  messages: CourseMessage[];
  inputValue: string;
  onInputChange: (val: string) => void;
  onSend: () => Promise<void>;
  onEditMessage?: (id: string, nextText: string) => Promise<boolean> | boolean | void;
  onDeleteMessage?: (id: string) => void;
  error?: string;
};

export function FloatingDoubtWidget({
  open,
  onOpenChange,
  courseName,
  messages,
  inputValue,
  onInputChange,
  onSend,
  onEditMessage,
  onDeleteMessage,
  error = ''
}: FloatingDoubtWidgetProps) {
  const reduceMotion = useReducedMotion();
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.div
            id="course-doubt-popup"
            role="dialog"
            aria-label={`${courseName} Doubt Support`}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.96 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-20 right-4 z-[var(--z-modal)] w-[min(400px,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-card)] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.45)] sm:right-6"
          >
            <CourseChatPanel
              title="Swapnil Sir"
              subtitle={`${courseName} · Replies sync live`}
              messages={messages}
              viewerRole="student"
              inputValue={inputValue}
              onInputChange={onInputChange}
              onSend={onSend}
              onEditMessage={onEditMessage}
              onDeleteMessage={onDeleteMessage}
              placeholder={`Ask a doubt about ${courseName}...`}
              sendLabel="Send"
              error={error}
              heightClassName="h-[min(460px,calc(100dvh-10rem))]"
              className="shadow-none"
              welcomeMessage={`Hey! Have a doubt about ${courseName}? Ask your question below and Swapnil Sir will reply right here.`}
              onClose={() => {
                onOpenChange(false);
                launcherRef.current?.focus();
              }}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <button
        ref={launcherRef}
        type="button"
        aria-expanded={open}
        aria-controls="course-doubt-popup"
        aria-label={open ? 'Close doubt support' : 'Open doubt support'}
        onClick={() => onOpenChange(!open)}
        className="fixed bottom-5 right-4 z-[var(--z-modal)] inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full border border-[var(--color-accent)] bg-[var(--color-accent)] px-4 text-sm font-semibold text-[var(--color-accent-ink)] shadow-[0_12px_32px_-8px_rgba(255,0,0,0.55)] transition-colors hover:border-[var(--color-accent-deep)] hover:bg-[var(--color-accent-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] sm:right-6"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageSquare className="h-5 w-5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{open ? 'Close' : 'Ask Doubt'}</span>
        {!open && messages.length > 0 ? (
          <span className="num inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-accent-ink)] px-1.5 text-[11px] font-bold text-[var(--color-accent)]">
            {messages.length}
          </span>
        ) : null}
      </button>
    </>
  );
}
