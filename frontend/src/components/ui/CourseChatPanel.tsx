'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Pencil, Smile, Trash2, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import FoldSend from '@/components/ui/FoldSend';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { CourseMessage } from '@/lib/course-messenger';
import { cn } from '@/lib/utils';

const EMOJI_LIST = [
  '👍', '❤️', '😂', '🙏', '🔥', '👏', '🤔', '✅',
  '📚', '🧮', '📐', '🎯', '💡', '✨', '💯', '✍️'
];

type CourseChatPanelProps = {
  title: string;
  subtitle?: string;
  messages: CourseMessage[];
  viewerRole: 'student' | 'admin';
  inputValue: string;
  onInputChange: (val: string) => void;
  onSend: () => Promise<void>;
  onEditMessage?: (id: string, nextText: string) => Promise<boolean> | boolean | void;
  onDeleteMessage?: (id: string) => void;
  placeholder: string;
  sendLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  heightClassName?: string;
  className?: string;
  onClose?: () => void;
  welcomeMessage?: string;
  showCount?: boolean;
  compact?: boolean;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CourseChatPanel({
  title,
  subtitle = '',
  messages,
  viewerRole,
  inputValue,
  onInputChange,
  onSend,
  onEditMessage,
  onDeleteMessage,
  placeholder,
  sendLabel = 'Send',
  disabled = false,
  loading = false,
  error = '',
  heightClassName = 'h-[480px] sm:h-[520px]',
  className = '',
  onClose,
  welcomeMessage,
  showCount = true,
  compact = false
}: CourseChatPanelProps) {
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sendBtnRef = useRef<HTMLButtonElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const editBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastCountRef = useRef(0);
  const nearBottomRef = useRef(true);

  const [showEmojis, setShowEmojis] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingIdRef = useRef<string | null>(null);
  const editRevisionRef = useRef(0);
  const savingEditRef = useRef(false);
  const [editDraft, setEditDraft] = useState('');

  useEffect(() => {
    editingIdRef.current = editingId;
  }, [editingId]);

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
  }, [loading]);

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
        behavior: smooth ? 'smooth' : 'auto'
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
  }, [messages.length, loading]);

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

  return (
    <div
      className={cn(
        'relative flex w-full flex-col rounded-[var(--radius-card)] border border-[var(--color-rule)] bg-[var(--color-surface-card)] shadow-sm',
        heightClassName,
        className
      )}
    >
      {/* Header */}
      <div
        className={cn(
          'flex shrink-0 items-center justify-between gap-2 rounded-t-[var(--radius-card)] border-b border-[var(--color-rule)] bg-[var(--color-paper-2)]',
          compact ? 'px-3 py-2' : 'px-3.5 py-3 sm:px-4'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Avatar className={compact ? 'h-7 w-7' : 'h-9 w-9'}>
            {viewerRole === 'student' ? (
              <AvatarImage src="/images/swapnil-portrait.jpeg" alt="Swapnil Boruah" />
            ) : (
              <AvatarFallback className="bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                ST
              </AvatarFallback>
            )}
          </Avatar>
          <div className="min-w-0">
            <h3 className={cn('truncate font-bold text-foreground', compact ? 'text-xs' : 'text-sm')}>
              {title}
            </h3>
            {subtitle ? (
              <p className={cn('truncate text-muted-foreground', compact ? 'text-[10px]' : 'text-xs')}>
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {showCount ? (
            <span className="num rounded-full border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
              {messages.length} {messages.length === 1 ? 'msg' : 'msgs'}
            </span>
          ) : null}
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close doubt messenger"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] text-foreground transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Scrollable Message Canvas */}
      <div
        className="relative min-h-0 flex-1 bg-[var(--color-paper)]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, var(--color-rule) 1px, transparent 0)',
          backgroundSize: '20px 20px'
        }}
      >
        <div ref={scrollWrapRef} className="h-full">
          <ScrollArea className="h-full">
            <div
              ref={listRef}
              role="log"
              aria-live="polite"
              aria-label={title}
              className={cn(
                'flex min-h-full flex-col justify-end',
                compact ? 'space-y-2 p-2.5 pb-3' : 'space-y-3 p-3 pb-5 sm:p-4 sm:pb-6'
              )}
            >
              {loading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Loading messages…
                </p>
              ) : messages.length === 0 && welcomeMessage ? (
                <div className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-4 text-sm leading-relaxed text-foreground shadow-sm">
                  <p>{welcomeMessage}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Swapnil Sir · Doubt Support · Ready to help
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isOwn = msg.sender === viewerRole;
                  const isAdmin = msg.sender === 'admin';
                  const isEditing = editingId === msg.id;
                  const canModify = isOwn && msg.id !== 'welcome-1';

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'chat-bubble-row flex items-end gap-2',
                        isOwn ? 'flex-row-reverse' : 'flex-row'
                      )}
                    >
                      <Avatar className={compact ? 'h-6 w-6' : 'h-7 w-7'}>
                        {isAdmin ? (
                          <AvatarImage src="/images/swapnil-portrait.jpeg" alt={msg.senderName} />
                        ) : (
                          <AvatarFallback className="bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                            {getInitials(msg.senderName)}
                          </AvatarFallback>
                        )}
                      </Avatar>

                      <div
                        className={cn(
                          'flex max-w-[82%] sm:max-w-[72%] flex-col gap-1',
                          isOwn ? 'items-end' : 'items-start'
                        )}
                      >
                        {msg.lessonTitle && viewerRole === 'admin' ? (
                          <span className="max-w-full truncate rounded-md border border-[var(--color-rule)] bg-[var(--color-surface-card)] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            Re: {msg.lessonTitle}
                          </span>
                        ) : null}

                        <div
                          className={cn(
                            'chat-bubble w-fit max-w-full rounded-2xl shadow-xs break-words [overflow-wrap:anywhere]',
                            compact ? 'px-2.5 py-1.5 text-xs leading-snug' : 'px-3.5 py-2 text-sm leading-relaxed',
                            isOwn
                              ? 'rounded-br-xs bg-[#ff0000] text-[#fffbfa]'
                              : 'rounded-bl-xs border border-[var(--color-rule)] bg-[var(--color-surface-card)] text-foreground'
                          )}
                        >
                          <div className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] opacity-85">
                            <span className="font-semibold">{msg.senderName}</span>
                            <span className="shrink-0 whitespace-nowrap">{msg.sentAt}</span>
                            {msg.edited ? <span className="shrink-0 whitespace-nowrap">· edited</span> : null}
                          </div>

                          {isEditing ? (
                            <div className="mt-1 flex items-center gap-1.5">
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
                                    cancelEdit(msg.id);
                                  }
                                }}
                                aria-label="Edit message"
                                className="min-w-0 flex-1 rounded-lg bg-black/20 px-2.5 py-1 text-sm text-white placeholder:text-white/60 focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                aria-label="Save edit"
                                onClick={() => commitEdit(msg.id)}
                                className="rounded-md bg-white/20 p-1.5 text-white hover:bg-white/30"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel edit"
                                onClick={() => cancelEdit(msg.id)}
                                className="rounded-md bg-white/15 p-1.5 text-white hover:bg-white/25"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div>{msg.text}</div>
                          )}
                        </div>

                        {canModify && !isEditing && (onEditMessage || onDeleteMessage) ? (
                          <div className="flex items-center gap-1 px-1">
                            {onEditMessage ? (
                              <button
                                ref={(el) => {
                                  editBtnRefs.current[msg.id] = el;
                                }}
                                type="button"
                                onClick={() => startEdit(msg)}
                                aria-label="Edit message"
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-[var(--color-paper-2)] hover:text-foreground"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Edit</span>
                              </button>
                            ) : null}
                            {onDeleteMessage ? (
                              <button
                                type="button"
                                onClick={() => onDeleteMessage(msg.id)}
                                aria-label="Delete message"
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Composer + Emoji Picker */}
      <div
        className={cn(
          'relative z-20 shrink-0 rounded-b-[var(--radius-card)] border-t border-[var(--color-rule)] bg-[var(--color-surface-card)]',
          compact ? 'p-2' : 'p-2.5 sm:p-3'
        )}
      >
        {showEmojis ? (
          <div
            role="dialog"
            aria-label="Emoji picker"
            className="absolute bottom-[calc(100%+8px)] left-2 right-2 z-30 grid grid-cols-8 gap-1 rounded-2xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-2 shadow-xl sm:left-3 sm:right-auto sm:w-72"
          >
            {EMOJI_LIST.map((emoji) => (
              <button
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

        {error ? (
          <p className="portal-error mb-2" role="alert">
            {error}
          </p>
        ) : null}

        <form className="chat-form flex min-w-0 w-full items-center gap-1.5 sm:gap-2" onSubmit={handleFormSubmit}>
          <button
            type="button"
            aria-label="Toggle emoji picker"
            aria-expanded={showEmojis}
            disabled={disabled}
            onClick={() => setShowEmojis((prev) => !prev)}
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full border border-[var(--color-rule-2)] bg-[var(--color-paper)] text-muted-foreground transition-colors hover:border-[var(--color-accent)] hover:text-foreground disabled:opacity-50',
              compact ? 'h-9 w-9' : 'h-11 w-11'
            )}
          >
            <Smile className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
          </button>

          <input
            ref={composerInputRef}
            type="text"
            placeholder={placeholder}
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            disabled={disabled}
            className={cn(
              'min-w-0 flex-1 rounded-full border border-[var(--color-rule-2)] bg-[var(--color-paper)] text-foreground placeholder:text-muted-foreground focus:border-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]',
              compact ? 'min-h-[36px] px-3 text-xs sm:text-xs' : 'min-h-[44px] px-3.5 text-base sm:px-4 sm:text-sm'
            )}
          />

          <FoldSend
            ref={sendBtnRef}
            onSend={onSend}
            label={sendLabel === 'Send' ? 'Send' : sendLabel}
            pendingLabel="Sending"
            successLabel="Sent"
            retryLabel="Retry"
            width={compact ? 74 : 92}
            height={compact ? 36 : 44}
            radius={compact ? 12 : 15}
            foldDuration={480}
            flightDuration={570}
            resetDelay={1700}
            disabled={disabled || !inputValue.trim()}
          />
        </form>
      </div>
    </div>
  );
}
