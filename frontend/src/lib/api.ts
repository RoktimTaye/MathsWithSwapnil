import { clearLastReceipt } from '@/lib/receipt';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: 'student' | 'admin';
};

export type BackendCourse = {
  id: string;
  slug: string;
  title: string;
  category?: string;
  tag?: string;
  format?: string;
  shortDescription?: string;
  description?: string | null;
  instructor?: string;
  priceInr: number;
  originalPriceInr: number | null;
  validityDays?: number;
  startAt?: string | null;
  thumbnailUrl?: string | null;
  isLive?: boolean;
  viewsCount?: number;
  lessonsCount?: number;
  quizzesCount?: number;
  enrolled?: boolean;
  enrollEnabled?: boolean;
};

export type BackendModule = {
  id: string;
  title: string;
  sortOrder: number;
};

export type BackendLessonFile = {
  id: string;
  title: string;
  url: string;
};

export type BackendQuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
};

export type BackendLesson = {
  id: string;
  moduleId: string | null;
  externalId: string | null;
  title: string;
  durationLabel: string | null;
  sortOrder: number;
  isFreePreview: boolean;
  postType?: 'stm-lessons' | 'stm-quizzes';
  videoProvider?: string | null;
  videoRef?: string | null;
  contentHtml?: string | null;
  files?: BackendLessonFile[];
  quizQuestions?: BackendQuizQuestion[];
};

export type RazorpayOrderResponse = {
  orderId: string;
  amount: number;
  currency: string;
  validityDays?: number;
  keyId: string;
};

export type AdminEnrollmentItem = {
  id: string;
  email: string;
  fullName: string;
  courseId: string;
  status: string;
  active: boolean;
  daysRemaining: number;
  currentPeriodEnd: string | null;
  createdAt: string;
};

export type AdminAnalyticsResponse = {
  days: number;
  activeEnrollments: number;
  totalEnrollments: number;
  windowRevenueInr: number;
  paidOrdersCount: number;
  series: Array<{ date: string; enrollments: number; revenueInr: number }>;
  recentEnrollments: Array<{
    id: string;
    email: string;
    fullName: string;
    courseId: string;
    status: string;
    active: boolean;
    date: string;
    currentPeriodEnd: string | null;
  }>;
};

export const adminEnrollmentsApi = {
  analytics: (days = 30) =>
    apiFetch<AdminAnalyticsResponse>(`/api/admin/analytics?days=${days}`),
  list: (courseSlug: string) =>
    apiFetch<{ enrollments: AdminEnrollmentItem[] }>(
      `/api/admin/enrollments?courseSlug=${encodeURIComponent(courseSlug)}`
    ),
  grant: (payload: {
    email: string;
    fullName?: string;
    courseSlug: string;
    days?: number;
    expiresAt?: string;
  }) =>
    apiFetch<{ ok: boolean }>('/api/admin/enrollments/grant', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  revoke: (payload: { email: string; courseSlug: string }) =>
    apiFetch<{ ok: boolean }>('/api/admin/enrollments/revoke', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  importRows: (payload: {
    defaultCourseSlug: string;
    days?: number;
    expiresAt?: string;
    rows: Array<{ email: string; fullName?: string; courseId?: string }>;
  }) =>
    apiFetch<{ ok: boolean; imported: number; skipped: number; currentPeriodEnd: string }>(
      '/api/admin/enrollments/import',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    ),
  setEnrollStatus: (payload: { courseSlug: string; enrollEnabled: boolean }) =>
    apiFetch<{ ok: boolean; courseSlug: string; courseId: string; enrollEnabled: boolean }>(
      '/api/admin/courses/enroll-status',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    )
};

export type SubscriptionRecord = {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  status: string;
  active: boolean;
  currentPeriodEnd: string | null;
  daysRemaining: number;
  enrolledAt: string;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = init.signal ? null : new AbortController();
  const timeoutId = controller ? globalThis.setTimeout(() => controller.abort(), 20000) : null;

  let res: Response;
  let data: { error?: unknown } | null = null;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: init.signal ?? controller?.signal,
      headers,
      credentials: 'include',
      cache: 'no-store'
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    data = isJson ? await res.json() : null;
  } catch (err) {
    if (controller?.signal.aborted) {
      throw new ApiError(408, 'Request timed out. Please try again.');
    }
    throw err;
  } finally {
    if (timeoutId !== null) globalThis.clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const retryHeader = res.headers.get('Retry-After');
    const retryAfterSeconds =
      retryHeader && /^\d+$/.test(retryHeader.trim()) ? Number(retryHeader.trim()) : undefined;
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      (res.status === 429 && retryAfterSeconds
        ? `Too many requests. Please retry in ${retryAfterSeconds}s.`
        : `Request failed (${res.status})`);
    throw new ApiError(res.status, message, retryAfterSeconds);
  }

  return data as T;
}

export const authApi = {
  me: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),
  login: (payload: { email: string; password: string }) =>
    apiFetch<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  register: (payload: { fullName: string; email: string; password: string }) =>
    apiFetch<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  logout: async () => {
    clearLastReceipt();
    return apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST'
    });
  },
  forgotPassword: (email: string) =>
    apiFetch<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  verifyResetOtp: (payload: { email: string; otp: string }) =>
    apiFetch<{ valid: boolean }>('/api/auth/verify-reset-otp', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  resetPassword: (payload: { email: string; otp: string; password: string }) =>
    apiFetch<{ ok: boolean }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};

export const coursesApi = {
  list: () => apiFetch<{ courses: BackendCourse[] }>('/api/courses'),
  getBySlug: (slug: string) =>
    apiFetch<{
      course: BackendCourse;
      enrolled: boolean;
      modules?: BackendModule[];
      lessons?: BackendLesson[];
    }>(`/api/courses/${encodeURIComponent(slug)}`),
  getLesson: (slug: string, lessonId: string) =>
    apiFetch<{ lesson: BackendLesson }>(
      `/api/courses/${encodeURIComponent(slug)}/lessons/${encodeURIComponent(lessonId)}`
    )
};

export const paymentsApi = {
  createOrder: (courseId: string) =>
    apiFetch<RazorpayOrderResponse>('/api/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ courseId })
    }),
  verify: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    apiFetch<{
      verified: boolean;
      courseId: string;
      currentPeriodEnd: string;
      paidAt?: string;
      method?: string | null;
    }>(
      '/api/payments/verify',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    )
};

export const subscriptionApi = {
  status: () =>
    apiFetch<{ active: boolean; subscriptions: SubscriptionRecord[] }>(
      '/api/subscription/status'
    )
};

export type CourseNoteFolder = {
  slug: string;
  name: string;
  count: number;
};

export type CourseNoteItem = {
  id: string;
  courseSlug: string;
  folderName: string;
  title: string;
  pageCount: number | null;
  updatedAt?: string;
};

export const notesApi = {
  list: () =>
    apiFetch<{ folders: CourseNoteFolder[]; notes: CourseNoteItem[] }>('/api/notes'),
  get: (id: string) =>
    apiFetch<{ note: CourseNoteItem }>(`/api/notes/${encodeURIComponent(id)}`),
  pageImageUrl: (id: string, page: number) =>
    `${API_URL}/api/notes/${encodeURIComponent(id)}/page/${page}`,
  upload: async (params: {
    courseSlug: string;
    folderName: string;
    title: string;
    file: File;
  }): Promise<{ note: CourseNoteItem }> => {
    const qs = new URLSearchParams({
      courseSlug: params.courseSlug,
      folderName: params.folderName,
      title: params.title
    });
    const res = await fetch(`${API_URL}/api/admin/notes/upload?${qs.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: params.file,
      credentials: 'include',
      cache: 'no-store'
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await res.json() : null;
    if (!res.ok) {
      const message =
        (data && typeof data.error === 'string' && data.error) ||
        `Upload failed (${res.status})`;
      throw new ApiError(res.status, message);
    }
    return data as { note: CourseNoteItem };
  },
  delete: (id: string) =>
    apiFetch<{ ok: boolean; id: string }>(`/api/admin/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    })
};

export type BackendCourseMessage = {
  id: string;
  studentId: string;
  sender: 'student' | 'admin';
  senderName: string;
  lessonTitle?: string;
  text: string;
  sentAt: string;
};

export const messagesApi = {
  counts: () =>
    apiFetch<{ countsBySlug: Record<string, number> }>('/api/admin/messages/counts'),
  list: (slug: string) =>
    apiFetch<{ messages: BackendCourseMessage[] }>(
      `/api/courses/${encodeURIComponent(slug)}/messages`
    ),
  send: (
    slug: string,
    payload: { content: string; lessonTitle?: string; studentId?: string }
  ) =>
    apiFetch<{ message: BackendCourseMessage }>(
      `/api/courses/${encodeURIComponent(slug)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    ),
  edit: (slug: string, id: string, content: string) =>
    apiFetch<{ message: BackendCourseMessage }>(
      `/api/courses/${encodeURIComponent(slug)}/messages/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ content })
      }
    ),
  remove: (slug: string, id: string) =>
    apiFetch<{ ok: boolean; id: string }>(
      `/api/courses/${encodeURIComponent(slug)}/messages/${encodeURIComponent(id)}`,
      {
        method: 'DELETE'
      }
    )
};
