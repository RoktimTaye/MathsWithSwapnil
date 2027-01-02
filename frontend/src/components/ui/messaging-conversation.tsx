'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Check, Copy, MoreHorizontal, Pencil, Smile, Trash2, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import FoldSend from '@/components/ui/FoldSend';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { CourseMessage } from '@/lib/course-messenger';
import { cn } from '@/lib/utils';

export type MessagingConversationProps = {
  title: string;
  subtitle?: string;
  messages: CourseMessage[];
  viewerRole: 'student' | 'admin';
  inputValue: string;
  onInputChange: (val: string) => void;
  onSend: () => Promise<void>;
  onEditMessage?: (id: string, nextText: string) => Promise<boolean> | boolean | void;
  onDeleteMessage?: (id: string) => void;
  placeholder?: string;
  error?: string;
  welcomeMessage?: string;
  onClose?: () => void;
  className?: string;
};

const EMOJI_LIST = ['👍', '❤️', '🙏', '🔥', '👏', '😊', '🤔', '✅', '💯', '🎉', '📚', '✏️', '📐', '💡', '🚀', '👋'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function MessagingConversation({
  title,
  subtitle = 'Doubt Support',
  messages,
  viewerRole,
  inputValue,
  onInputChange,
  onSend,
  onEditMessage,
  onDeleteMessage,
  placeholder = 'Type your doubt…',
  error = '',
  welcomeMessage,
  onClose,
  className,
}: MessagingConversationProps) {
  const reduceMotion = useReducedMotion();
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sendBtnRef = useRef<HTMLButtonElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const emojiToggleRef = useRef<HTMLButtonElement>(null);
  const firstEmojiBtnRef = useRef<HTMLButtonElement>(null);
  const editBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastCountRef = useRef(0);
  const nearBottomRef = useRef(true);

  const [showEmojis, setShowEmojis] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingIdRef = useRef<string | null>(null);
  const editRevisionRef = useRef(0);
  const savingEditRef = useRef(false);
  const [editDraft, setEditDraft] = useState('');

  useEffect(() => {
    editingIdRef.current = editingId;
  }, [editingId]);

  const pendingMenuFocusRef = useRef<{ closedId: string | null; deleted?: boolean } | null>(null);

  useEffect(() => {
    if (activeMenuId !== null || !pendingMenuFocusRef.current) return;
    const { closedId, deleted } = pendingMenuFocusRef.current;
    pendingMenuFocusRef.current = null;
    const id = requestAnimationFrame(() => {
      if (!deleted && closedId && editBtnRefs.current[closedId]) {
        editBtnRefs.current[closedId]?.focus();
        return;
      }
      const surviving = messages.find((m) => m.id !== closedId && editBtnRefs.current[m.id]);
      if (surviving && editBtnRefs.current[surviving.id]) {
        editBtnRefs.current[surviving.id]?.focus();
      } else {
        composerInputRef.current?.focus();
      }
    });
    return () => cancelAnimationFrame(id);
  }, [activeMenuId, messages]);

  useEffect(() => {
    if (!activeMenuId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-msg-menu]')) return;
      setActiveMenuId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        pendingMenuFocusRef.current = { closedId: activeMenuId };
        setActiveMenuId(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [activeMenuId]);

  function clearHoldTimer() {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartPosRef.current = null;
  }

  useEffect(() => {
    const viewport = scrollWrapRef.current?.querySelector(
      '[data-slot="scroll-area-viewport"]'
    ) as HTMLElement | null;
    if (!viewport) return;

    const updateNearBottom = () => {
      nearBottomRef.current =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 64;
    };
    updateNearBottom();
    viewport.addEventListener('scroll', updateNearBottom, { passive: true });
    return () => viewport.removeEventListener('scroll', updateNearBottom);
  }, []);

  useEffect(() => {
    const getViewport = () =>
      scrollWrapRef.current?.querySelector(
        '[data-slot="scroll-area-viewport"]'
      ) as HTMLElement | null;

    const scrollToBottom = (smooth: boolean) => {
      const viewport = getViewport();
      if (!viewport) return;
      viewport.scrollTo({
        top: viewport.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
      nearBottomRef.current = true;
    };

    const isInitialLoad = lastCountRef.current === 0 && messages.length > 0;
    const isNewMessage = lastCountRef.current > 0 && messages.length > lastCountRef.current;
    const shouldAutoScroll = isInitialLoad || (isNewMessage && nearBottomRef.current);
    lastCountRef.current = messages.length;

    let raf = 0;
    let timer = 0;
    if (shouldAutoScroll) {
      raf = requestAnimationFrame(() => scrollToBottom(isNewMessage));
      timer = window.setTimeout(() => scrollToBottom(isNewMessage), 80);
    }

    const listEl = listRef.current;
    const mo = listEl
      ? new MutationObserver((mutations) => {
          const addedMessage = mutations.some((m) => m.addedNodes.length > 0);
          if (addedMessage && nearBottomRef.current) {
            scrollToBottom(true);
          }
        })
      : null;
    if (listEl && mo) {
      mo.observe(listEl, { childList: true });
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (timer) window.clearTimeout(timer);
      mo?.disconnect();
    };
  }, [messages.length]);

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setShowEmojis(false);
    sendBtnRef.current?.click();
  }

  function startEdit(msg: CourseMessage) {
    editRevisionRef.current += 1;
    editingIdRef.current = msg.id;
    setEditingId(msg.id);
    setEditDraft(msg.text);
  }

  function cancelEdit(id: string) {
    editRevisionRef.current += 1;
    editingIdRef.current = null;
    setEditingId(null);
    setEditDraft('');
    requestAnimationFrame(() => editBtnRefs.current[id]?.focus());
  }

  async function commitEdit(id: string) {
    if (savingEditRef.current) return;
    const saveRevision = editRevisionRef.current;
    const trimmed = editDraft.trim();
    if (trimmed && onEditMessage) {
      savingEditRef.current = true;
      try {
        const ok = await onEditMessage(id, trimmed);
        if (ok === false) return;
      } finally {
        savingEditRef.current = false;
      }
    }
    if (editingIdRef.current === id && editRevisionRef.current === saveRevision) {
      editingIdRef.current = null;
      setEditingId(null);
      setEditDraft('');
      requestAnimationFrame(() => editBtnRefs.current[id]?.focus());
    }
  }

  async function copyMessage(id: string, text: string) {
    setCopyError('');
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {
      setCopiedId(null);
      setCopyError('Could not copy message to clipboard.');
    }
  }

  const selectedMsg = activeMenuId ? messages.find((m) => m.id === activeMenuId) : undefined;
  const canEditSelected = Boolean(
    selectedMsg && selectedMsg.sender === viewerRole && selectedMsg.id !== 'welcome-1'
  );

  function handleDismissMenu() {
    pendingMenuFocusRef.current = { closedId: activeMenuId };
    setActiveMenuId(null);
  }

  function handleCopySelected() {
    if (!selectedMsg) return;
    copyMessage(selectedMsg.id, selectedMsg.text);
    pendingMenuFocusRef.current = { closedId: selectedMsg.id };
    setActiveMenuId(null);
  }

  function handleDeleteSelected() {
    if (!selectedMsg || !onDeleteMessage) return;
    const deletedId = selectedMsg.id;
    pendingMenuFocusRef.current = { closedId: deletedId, deleted: true };
    setActiveMenuId(null);
    onDeleteMessage(deletedId);
  }

  return (
    <div
      className={cn(
        'flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--color-surface-card)] text-foreground sm:mx-auto sm:h-[min(78vh,660px)] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-[var(--color-rule)] sm:shadow-2xl',
        className
      )}
    >
      {/* Header (switches to WhatsApp-style selection bar when a message is held) */}
      <div
        data-msg-menu
        className="sticky top-0 z-10 flex min-h-[64px] shrink-0 items-center justify-between gap-3 border-b border-[var(--color-rule)] bg-[var(--color-surface-card)] px-4 py-3"
      >
        {activeMenuId ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="flex w-full items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Clear selection"
                onClick={handleDismissMenu}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-[var(--color-paper-2)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-sm font-semibold">1 selected</span>
            </div>
            <div className="flex items-center gap-1">
              {selectedMsg ? (
                <button
                  type="button"
                  onClick={handleCopySelected}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-[var(--color-paper-2)]"
                >
                  <Copy className="size-3.5" />
                  <span>Copy</span>
                </button>
              ) : null}
              {canEditSelected && selectedMsg && onEditMessage ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveMenuId(null);
                    startEdit(selectedMsg);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-[var(--color-paper-2)]"
                >
                  <Pencil className="size-3.5" />
                  <span>Edit</span>
                </button>
              ) : null}
              {canEditSelected && selectedMsg && onDeleteMessage ? (
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10"
                >
                  <Trash2 className="size-3.5" />
                  <span>Delete</span>
                </button>
              ) : null}
            </div>
          </motion.div>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative shrink-0">
                <Avatar className="h-10 w-10">
                  {viewerRole === 'student' ? (
                    <AvatarImage src="/images/swapnil-portrait.jpeg" alt={title} />
                  ) : (
                    <AvatarFallback className="bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                      ST
                    </AvatarFallback>
                  )}
                </Avatar>
              </div>
              <div className="flex min-w-0 flex-col">
                <div className="truncate text-base font-semibold">{title}</div>
                {subtitle ? (
                  <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
                ) : null}
              </div>
            </div>

            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close conversation"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--color-rule-2)] bg-[var(--color-paper)] text-foreground transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </>
        )}
      </div>

      {/* Messages */}
      <div className="min-h-0 flex-1 bg-[var(--color-paper)]">
        <div ref={scrollWrapRef} className="h-full">
          <ScrollArea
            aria-label="Conversation transcript"
            className="h-full px-4 py-3"
          >
            <div
              ref={listRef}
              role="log"
              aria-live="polite"
              aria-label={title}
              className="flex min-h-full flex-col justify-end gap-4 pb-2"
            >
              {messages.length === 0 && welcomeMessage ? (
                <div className="my-4 rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-4 text-sm leading-relaxed text-foreground shadow-xs">
                  <p>{welcomeMessage}</p>
                </div>
              ) : null}

              {messages.map((msg) => {
                const isMe = msg.sender === viewerRole;
                const isAdmin = msg.sender === 'admin';
                const isEditing = editingId === msg.id;

                const isSelected = activeMenuId === msg.id && !isEditing;

                return (
                  <motion.div
                    key={msg.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className={cn(
                      'group -mx-2 flex gap-2.5 rounded-xl px-2 py-1 transition-colors',
                      isMe ? 'justify-end' : 'justify-start',
                      isSelected && 'bg-[var(--color-accent)]/12'
                    )}
                  >
                    <div
                      className={cn(
                        'flex max-w-[85%] sm:max-w-[76%] items-start gap-2.5',
                        isMe ? 'flex-row-reverse' : undefined
                      )}
                    >
                      <Avatar className="size-8 shrink-0">
                        {isAdmin ? (
                          <AvatarImage src="/images/swapnil-portrait.jpeg" alt={msg.senderName} />
                        ) : (
                          <AvatarFallback className="bg-[var(--color-accent-soft)] text-xs font-semibold text-[var(--color-accent)]">
                            {getInitials(msg.senderName)}
                          </AvatarFallback>
                        )}
                      </Avatar>

                      <div className={cn('relative min-w-0', isMe ? 'items-end flex flex-col' : 'items-start flex flex-col')}>
                        <div
                          onPointerDown={(e) => {
                            if (isEditing || e.button === 2) return;
                            clearHoldTimer();
                            holdStartPosRef.current = { x: e.clientX, y: e.clientY };
                            holdTimerRef.current = window.setTimeout(() => {
                              setActiveMenuId(msg.id);
                              navigator.vibrate?.(12);
                              holdTimerRef.current = null;
                            }, 400);
                          }}
                          onPointerMove={(e) => {
                            if (!holdStartPosRef.current) return;
                            const dx = Math.abs(e.clientX - holdStartPosRef.current.x);
                            const dy = Math.abs(e.clientY - holdStartPosRef.current.y);
                            if (dx > 8 || dy > 8) clearHoldTimer();
                          }}
                          onPointerUp={clearHoldTimer}
                          onPointerCancel={clearHoldTimer}
                          onContextMenu={(e) => {
                            if (isEditing) return;
                            e.preventDefault();
                            clearHoldTimer();
                            setActiveMenuId((prev) => (prev === msg.id ? null : msg.id));
                          }}
                          className={cn(
                            'w-fit max-w-full select-none rounded-xl px-3.5 py-2 text-sm leading-relaxed break-words [overflow-wrap:anywhere] transition-transform',
                            activeMenuId === msg.id && 'scale-[0.98] ring-2 ring-[var(--color-accent)]/40',
                            isMe
                              ? 'bg-[#ff0000] text-[#fffbfa]'
                              : 'border border-[var(--color-rule)] bg-[var(--color-surface-card)] text-foreground'
                          )}
                        >
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editDraft}
                                onChange={(e) => {
                                  editRevisionRef.current += 1;
                                  setEditDraft(e.target.value);
                                }}
                                onKeyDown={(e) => {
                                  if (e.nativeEvent.isComposing) return;
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitEdit(msg.id);
                                  } else if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    cancelEdit(msg.id);
                                  }
                                }}
                                aria-label="Edit message"
                                className="min-w-0 flex-1 rounded-md bg-black/20 px-2.5 py-1 text-sm text-white placeholder:text-white/60 focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                aria-label="Save edit"
                                onClick={() => commitEdit(msg.id)}
                                className="rounded bg-white/20 p-1 text-white hover:bg-white/30"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel edit"
                                onClick={() => cancelEdit(msg.id)}
                                className="rounded bg-white/15 p-1 text-white hover:bg-white/25"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            msg.text
                          )}
                        </div>

                        <div
                          className={cn(
                            'mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground',
                            isMe ? 'justify-end' : 'justify-start'
                          )}
                        >
                          {!isMe ? <span className="font-medium">{msg.senderName}</span> : null}
                          <time dateTime={msg.sentAt}>{msg.sentAt}</time>
                          {msg.edited ? <span>· edited</span> : null}
                          {copiedId === msg.id ? (
                            <span className="font-medium text-emerald-500">· Copied</span>
                          ) : null}
                          {!isEditing ? (
                            <button
                              ref={(el) => {
                                editBtnRefs.current[msg.id] = el;
                              }}
                              type="button"
                              data-msg-menu
                              aria-label="Message actions"
                              aria-expanded={activeMenuId === msg.id}
                              onClick={() =>
                                setActiveMenuId((prev) => (prev === msg.id ? null : msg.id))
                              }
                              className="inline-flex items-center rounded p-0.5 text-muted-foreground transition-opacity hover:text-foreground [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100"
                            >
                              <MoreHorizontal className="size-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Composer */}
      <div className="relative z-20 shrink-0 border-t border-[var(--color-rule)] bg-[var(--color-surface-card)] p-3">
        {showEmojis ? (
          <div
            role="dialog"
            aria-label="Emoji picker"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setShowEmojis(false);
                requestAnimationFrame(() => emojiToggleRef.current?.focus());
              }
            }}
            className="absolute bottom-[calc(100%+8px)] left-3 right-3 z-30 grid grid-cols-8 gap-1 rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-2 shadow-xl sm:right-auto sm:w-72"
          >
            {EMOJI_LIST.map((emoji, idx) => (
              <button
                ref={idx === 0 ? firstEmojiBtnRef : undefined}
                key={emoji}
                type="button"
                onClick={() => {
                  onInputChange(`${inputValue}${emoji}`);
                  setShowEmojis(false);
                  requestAnimationFrame(() => composerInputRef.current?.focus());
                }}
                className="flex h-9 items-center justify-center rounded-lg text-lg transition-colors hover:bg-[var(--color-paper-2)]"
                aria-label={`Insert ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null}

        {error || copyError ? (
          <p className="portal-error mb-2" role="alert">
            {error || copyError}
          </p>
        ) : null}

        <form className="flex min-w-0 w-full items-center gap-2" onSubmit={handleFormSubmit}>
          <button
            ref={emojiToggleRef}
            type="button"
            aria-label="Toggle emoji picker"
            aria-expanded={showEmojis}
            onClick={() => {
              setShowEmojis((prev) => {
                const next = !prev;
                if (next) {
                  requestAnimationFrame(() => firstEmojiBtnRef.current?.focus());
                }
                return next;
              });
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-rule-2)] bg-[var(--color-paper)] text-muted-foreground transition-colors hover:border-[var(--color-accent)] hover:text-foreground"
          >
            <Smile className="size-4" />
          </button>

          <input
            ref={composerInputRef}
            type="text"
            placeholder={placeholder}
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            className="min-h-[42px] min-w-0 flex-1 rounded-full border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
          />

          <FoldSend
            ref={sendBtnRef}
            onSend={onSend}
            label="Send"
            pendingLabel="Sending"
            successLabel="Sent"
            retryLabel="Retry"
            width={88}
            height={42}
            radius={14}
            foldDuration={480}
            flightDuration={570}
            resetDelay={1700}
            disabled={!inputValue.trim()}
          />
        </form>
      </div>
    </div>
  );
}
