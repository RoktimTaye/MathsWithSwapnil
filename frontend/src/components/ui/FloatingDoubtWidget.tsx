'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { MessageSquare } from 'lucide-react';
import { useEffect, useRef } from 'react';
import MessagingConversation from '@/components/ui/messaging-conversation';
import type { CourseMessage } from '@/lib/course-messenger';

type FloatingDoubtWidgetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseName: string;
  messages: CourseMessage[];
  unreadAdminCount?: number;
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
  unreadAdminCount = 0,
  inputValue,
  onInputChange,
  onSend,
  onEditMessage,
  onDeleteMessage,
  error = '',
}: FloatingDoubtWidgetProps) {
  const reduceMotion = useReducedMotion();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(open);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      const id = requestAnimationFrame(() => launcherRef.current?.focus());
      wasOpenRef.current = open;
      return () => cancelAnimationFrame(id);
    }
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dialogEl = dialogRef.current;
    const siblings: HTMLElement[] = [];
    if (dialogEl && typeof document !== 'undefined') {
      for (const child of Array.from(document.body.children)) {
        if (child instanceof HTMLElement && !child.contains(dialogEl) && !child.inert) {
          child.inert = true;
          siblings.push(child);
        }
      }
      const focusable = dialogEl.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length > 0 && !dialogEl.contains(document.activeElement)) {
        requestAnimationFrame(() => focusable[0]?.focus());
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        return;
      }
      if (e.key === 'Tab' && dialogEl) {
        const focusable = Array.from(
          dialogEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      for (const el of siblings) {
        el.inert = false;
      }
    };
  }, [open, onOpenChange]);

  const hasAlert = !open && unreadAdminCount > 0;
  const launcherLabel = open
    ? 'Close doubt support'
    : hasAlert
      ? `Open doubt support (${unreadAdminCount} new ${unreadAdminCount === 1 ? 'reply' : 'replies'} from Swapnil Sir)`
      : 'Open doubt support';

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.div
            ref={dialogRef}
            id="course-doubt-popup"
            role="dialog"
            aria-modal="true"
            aria-label={`${courseName} Doubt Support`}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                onOpenChange(false);
              }
            }}
            className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-black/60 backdrop-blur-xs sm:p-6"
          >
            <motion.div
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full sm:max-w-2xl"
            >
              <MessagingConversation
                title="Swapnil Sir"
                subtitle={courseName}
                messages={messages}
                viewerRole="student"
                inputValue={inputValue}
                onInputChange={onInputChange}
                onSend={onSend}
                onEditMessage={onEditMessage}
                onDeleteMessage={onDeleteMessage}
                placeholder={`Ask a doubt about ${courseName}…`}
                error={error}
                welcomeMessage={`Hey! Have a doubt about ${courseName}? Ask your question below and Swapnil Sir will reply right here.`}
                onClose={() => {
                  onOpenChange(false);
                }}
              />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {!open ? (
        <motion.button
          ref={launcherRef}
          type="button"
          aria-expanded={open}
          aria-controls="course-doubt-popup"
          aria-label={launcherLabel}
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 450, damping: 28 }}
          onClick={() => onOpenChange(true)}
          className="fixed bottom-5 right-4 z-[var(--z-modal)] inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full border border-[var(--color-accent)] bg-[var(--color-accent)] px-4 text-sm font-semibold text-[var(--color-accent-ink)] shadow-[0_12px_32px_-8px_rgba(255,0,0,0.55)] transition-colors hover:border-[var(--color-accent-deep)] hover:bg-[var(--color-accent-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] sm:right-6"
        >
          <MessageSquare className="h-5 w-5" aria-hidden="true" />
          <span className="hidden sm:inline">
            {hasAlert ? 'New Reply' : 'Ask Doubt'}
          </span>
          <AnimatePresence>
            {hasAlert ? (
              <motion.span
                key="unread-alert"
                initial={reduceMotion ? { opacity: 1 } : { scale: 0.6, opacity: 0 }}
                animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                className="num inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-accent-ink)] px-1.5 text-[11px] font-bold text-[var(--color-accent)]"
              >
                {unreadAdminCount}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </motion.button>
      ) : null}
    </>
  );
}
