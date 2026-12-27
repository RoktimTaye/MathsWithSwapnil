export type CourseMessage = {
  id: string;
  sender: 'student' | 'admin';
  senderName: string;
  lessonTitle?: string;
  text: string;
  sentAt: string;
  edited?: boolean;
};

const KEY_PREFIX = 'mws-course-messenger-';
const LOCK_PREFIX = 'mws-course-messenger-lock-';

export function getCourseMessengerStorageKey(slug: string): string {
  return `${KEY_PREFIX}${slug}`;
}

const defaultMessages = (courseName: string): CourseMessage[] => [
  {
    id: 'welcome-1',
    sender: 'admin',
    senderName: 'Swapnil Boruah',
    text: `Welcome to ${courseName}! If you get stuck on any problem or lesson, send your message here and I will reply.`,
    sentAt: 'Instructor'
  }
];

export function loadCourseMessages(slug: string, courseName: string): CourseMessage[] {
  if (typeof window === 'undefined') return defaultMessages(courseName);
  try {
    const raw = localStorage.getItem(getCourseMessengerStorageKey(slug));
    if (!raw) return defaultMessages(courseName);
    const parsed = JSON.parse(raw) as CourseMessage[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultMessages(courseName);
  } catch {
    return defaultMessages(courseName);
  }
}

export function createCourseMessage(
  sender: 'student' | 'admin',
  senderName: string,
  text: string,
  lessonTitle?: string
): CourseMessage {
  const uniqueSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);

  return {
    id: `${sender}-${Date.now()}-${uniqueSuffix}`,
    sender,
    senderName,
    lessonTitle,
    text,
    sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
}

/** Acquires a short-lived localStorage mutex per course slug so cross-tab writes serialize cleanly. */
function withCourseStorageLock<T>(slug: string, fn: () => T): T {
  if (typeof window === 'undefined') return fn();
  const lockKey = `${LOCK_PREFIX}${slug}`;
  const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const deadline = Date.now() + 150;
  let acquired = false;

  try {
    while (Date.now() < deadline) {
      const existing = localStorage.getItem(lockKey);
      if (existing) {
        try {
          const parsed = JSON.parse(existing) as { token: string; expiresAt: number };
          if (parsed.expiresAt > Date.now()) continue;
        } catch {
          // stale or malformed lock; overwrite it
        }
      }
      localStorage.setItem(lockKey, JSON.stringify({ token, expiresAt: Date.now() + 2000 }));
      const check = localStorage.getItem(lockKey);
      if (check && check.includes(token)) {
        acquired = true;
        break;
      }
    }
  } catch {
    // proceed even if lock storage throws
  }

  try {
    return fn();
  } finally {
    if (acquired) {
      try {
        const current = localStorage.getItem(lockKey);
        if (current && current.includes(token)) {
          localStorage.removeItem(lockKey);
        }
      } catch {
        // ignore lock cleanup errors
      }
    }
  }
}

export function saveCourseMessages(slug: string, messages: CourseMessage[]): boolean {
  if (typeof window === 'undefined') return false;
  return withCourseStorageLock(slug, () => {
    try {
      const key = getCourseMessengerStorageKey(slug);
      const raw = localStorage.getItem(key);
      let existing: CourseMessage[] = [];
      if (raw) {
        const parsed = JSON.parse(raw) as CourseMessage[];
        if (Array.isArray(parsed)) existing = parsed;
      }
      const seen = new Set(existing.map((m) => m.id));
      const merged = [...existing];
      for (const msg of messages) {
        if (!seen.has(msg.id)) {
          seen.add(msg.id);
          merged.push(msg);
        }
      }
      localStorage.setItem(key, JSON.stringify(merged));
      return true;
    } catch {
      return false;
    }
  });
}

/** Reconciles a new message against the latest stored thread under a cross-tab lock before saving. */
export function appendCourseMessage(
  slug: string,
  courseName: string,
  message: CourseMessage
): { ok: boolean; messages: CourseMessage[] } {
  if (typeof window === 'undefined') return { ok: false, messages: defaultMessages(courseName) };
  return withCourseStorageLock(slug, () => {
    const latest = loadCourseMessages(slug, courseName);
    const merged = latest.some((item) => item.id === message.id) ? latest : [...latest, message];
    try {
      localStorage.setItem(getCourseMessengerStorageKey(slug), JSON.stringify(merged));
      return { ok: true, messages: merged };
    } catch {
      return { ok: false, messages: latest };
    }
  });
}

/** Updates a message's text in place under the cross-tab lock. */
export function editCourseMessage(
  slug: string,
  courseName: string,
  messageId: string,
  nextText: string
): { ok: boolean; messages: CourseMessage[] } {
  const trimmed = nextText.trim();
  if (typeof window === 'undefined' || !trimmed) {
    return { ok: false, messages: loadCourseMessages(slug, courseName) };
  }
  return withCourseStorageLock(slug, () => {
    const latest = loadCourseMessages(slug, courseName);
    const updated = latest.map((m) =>
      m.id === messageId ? { ...m, text: trimmed, edited: true } : m
    );
    try {
      localStorage.setItem(getCourseMessengerStorageKey(slug), JSON.stringify(updated));
      return { ok: true, messages: updated };
    } catch {
      return { ok: false, messages: latest };
    }
  });
}

/** Deletes a message by ID under the cross-tab lock. */
export function deleteCourseMessage(
  slug: string,
  courseName: string,
  messageId: string
): { ok: boolean; messages: CourseMessage[] } {
  if (typeof window === 'undefined') return { ok: false, messages: defaultMessages(courseName) };
  return withCourseStorageLock(slug, () => {
    const latest = loadCourseMessages(slug, courseName);
    const updated = latest.filter((m) => m.id !== messageId);
    try {
      localStorage.setItem(getCourseMessengerStorageKey(slug), JSON.stringify(updated));
      return { ok: true, messages: updated };
    } catch {
      return { ok: false, messages: latest };
    }
  });
}
