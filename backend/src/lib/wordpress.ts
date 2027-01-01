import { getEnv } from '../env.js';

export type WpCourseSummary = {
  id: string;
  slug: string;
  title: string;
  category: string;
  tag: string;
  format: string;
  shortDescription: string;
  instructor: string;
  priceInr: number;
  originalPriceInr: number | null;
  validityDays: number;
  startAt: string | null;
  thumbnailUrl: string | null;
  isLive: boolean;
  viewsCount: number;
  lessonsCount: number;
  quizzesCount: number;
};

export type WpCourseDetail = WpCourseSummary & {
  description: string | null;
};

export type WpModule = {
  id: string;
  title: string;
  sortOrder: number;
};

export type WpCourseFile = {
  id: string;
  title: string;
  url: string;
};

export type WpQuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
};

export type WpLesson = {
  id: string;
  courseId: string;
  moduleId: string | null;
  externalId: string | null;
  title: string;
  durationLabel: string | null;
  sortOrder: number;
  isFreePreview: boolean;
  videoProvider: string | null;
  videoRef: string | null;
  postType: 'stm-lessons' | 'stm-quizzes';
  contentHtml?: string | null;
  files?: WpCourseFile[];
  quizQuestions?: WpQuizQuestion[];
};

type RawAllCoursesResponse = {
  pages?: number;
  total?: number;
  courses?: Array<{
    id: number;
    title: string;
    category?: { id?: number; name?: string; slug?: string } | null;
    status?: string;
    view_url?: string;
    current_students?: number;
    lessons_count?: number;
    quizzes_count?: number;
    pricing?: {
      mode?: string;
      plans?: Array<{
        type?: string;
        price?: number | null;
        sale_price?: number | null;
      }>;
    };
    author?: { id?: number; name?: string } | null;
  }>;
};

type RawCourseEditResponse = {
  course?: {
    id: number;
    slug?: string;
    title?: string;
    excerpt?: string;
    content?: string;
    status?: string;
  };
};

type RawCourseSettingsResponse = {
  course?: {
    image?: { url?: string } | null;
    start_date?: string | null;
    expiration?: boolean | null;
    end_time?: number | string | null;
  };
};

type RawCurriculumResponse = {
  sections?: Array<{
    id: number;
    title?: string;
    order?: number;
  }>;
  materials?: Array<{
    id: number;
    title?: string;
    post_id: number;
    post_type?: string;
    lesson_type?: string;
    section_id?: number;
    order?: number;
    preview?: boolean;
  }>;
};

type RawLessonDetailResponse = {
  lesson?: {
    id: number;
    title?: string;
    content?: string | null;
    files?: Array<{ id?: number; label?: string; title?: string; url?: string }>;
    pdf_file?: Array<{ id?: number; label?: string; title?: string; url?: string }>;
    type?: string;
    duration?: string | null;
    preview?: boolean;
    video_type?: string | null;
    youtube_url?: string | null;
    vimeo_url?: string | null;
    external_url?: string | null;
    embed_ctx?: string | null;
    video?: { url?: string } | null;
  };
};

type RawQuizDetailResponse = {
  quiz?: {
    id: number;
    title?: string;
    questions?: Array<{
      id?: number;
      title?: string;
      question?: string;
      question_explanation?: string;
      answers?: Array<{ text?: string; isTrue?: boolean | string | number }>;
    }>;
  };
};

const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 500;
const DEFAULT_VALIDITY_DAYS = 30;

function setBoundedCache<T>(cache: Map<string, T>, key: string, value: T): void {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}

let coursesCache: { expiresAt: number; data: WpCourseSummary[] } | null = null;
const detailCache = new Map<
  string,
  { expiresAt: number; course: WpCourseDetail; modules: WpModule[]; lessons: WpLesson[] }
>();
const lessonCache = new Map<string, { expiresAt: number; lesson: Partial<WpLesson> }>();

function getAuthHeaders(): { baseUrl: string; headers: Record<string, string> } {
  const env = getEnv();
  if (!env.WP_API_URL || !env.WP_API_USER || !env.WP_API_APP_PASSWORD) {
    throw new Error(
      'Missing WordPress REST API configuration: set WP_API_URL, WP_API_USER, and WP_API_APP_PASSWORD'
    );
  }
  const baseUrl = env.WP_API_URL.replace(/\/$/, '');
  const token = Buffer.from(`${env.WP_API_USER}:${env.WP_API_APP_PASSWORD}`).toString('base64');
  return {
    baseUrl,
    headers: {
      Authorization: `Basic ${token}`,
      Accept: 'application/json',
    },
  };
}

async function wpFetch<T>(path: string): Promise<T> {
  const { baseUrl, headers } = getAuthHeaders();
  const res = await fetch(`${baseUrl}${path}`, { headers, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    throw new Error(`WordPress REST API error (${res.status}) on ${path}`);
  }
  return (await res.json()) as T;
}

function extractSlug(viewUrl: string | undefined, title: string, id: number): string {
  if (viewUrl) {
    try {
      const u = new URL(viewUrl);
      const parts = u.pathname.split('/').filter(Boolean);
      const last = parts[parts.length - 1];
      if (last) return last;
    } catch {
      // fall through
    }
  }
  const slugified = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slugified || `course-${id}`;
}

function stripHtml(html: string | undefined | null): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&minus;/gi, '−')
    .replace(/&times;/gi, '×')
    .replace(/&divide;/gi, '÷')
    .replace(/&plusmn;/gi, '±')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

function resolvePricing(pricing: NonNullable<RawAllCoursesResponse['courses']>[number]['pricing']): {
  priceInr: number;
  originalPriceInr: number | null;
} {
  const oneTime = pricing?.plans?.find((p) => p.type === 'one_time');
  const regular = typeof oneTime?.price === 'number' && oneTime.price > 0 ? oneTime.price : 0;
  const sale =
    typeof oneTime?.sale_price === 'number' && oneTime.sale_price > 0 ? oneTime.sale_price : null;

  if (sale !== null && (regular === 0 || sale < regular)) {
    return {
      priceInr: Math.round(sale),
      originalPriceInr: regular > sale ? Math.round(regular) : null,
    };
  }
  return { priceInr: Math.round(regular), originalPriceInr: null };
}

function resolveValidityDays(course: RawCourseSettingsResponse['course']): number {
  if (course?.expiration === false) {
    return DEFAULT_VALIDITY_DAYS;
  }
  const raw = course?.end_time;
  const parsed = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.round(parsed);
  }
  return DEFAULT_VALIDITY_DAYS;
}

export async function listWpCourses(): Promise<WpCourseSummary[]> {
  if (coursesCache && coursesCache.expiresAt > Date.now()) {
    return coursesCache.data;
  }

  const data = await wpFetch<RawAllCoursesResponse>('/wp-json/masterstudy-lms/v2/all-courses?per_page=100');
  const published = (data.courses ?? []).filter((c) => c.status === 'publish');

  const mapped: WpCourseSummary[] = await Promise.all(
    published.map(async (c) => {
      const { priceInr, originalPriceInr } = resolvePricing(c.pricing);
      const categoryName = c.category?.name?.trim() || 'Mathematics';
      const lessonsCount = c.lessons_count ?? 0;
      const quizzesCount = c.quizzes_count ?? 0;

      let thumbnailUrl: string | null = null;
      let startAt: string | null = null;
      let validityDays = DEFAULT_VALIDITY_DAYS;
      try {
        const settings = await wpFetch<RawCourseSettingsResponse>(
          `/wp-json/masterstudy-lms/v2/courses/${c.id}/settings`
        );
        thumbnailUrl = settings.course?.image?.url ?? null;
        validityDays = resolveValidityDays(settings.course);
        const rawStart = settings.course?.start_date;
        if (typeof rawStart === 'string' && rawStart.trim()) {
          const parsedMs = Date.parse(rawStart);
          if (Number.isFinite(parsedMs)) {
            startAt = new Date(parsedMs).toISOString();
          }
        }
      } catch {
        thumbnailUrl = null;
      }

      return {
        id: String(c.id),
        slug: extractSlug(c.view_url, c.title, c.id),
        title: c.title,
        category: categoryName,
        tag: categoryName,
        format: quizzesCount > 0 ? 'Video + Quizzes' : 'Video Course',
        shortDescription:
          lessonsCount > 0
            ? `${lessonsCount} video lessons${quizzesCount > 0 ? ` · ${quizzesCount} quizzes` : ''} by ${c.author?.name || 'Swapnil Boruah'}`
            : `Course by ${c.author?.name || 'Swapnil Boruah'}`,
        instructor: c.author?.name || 'Swapnil Boruah',
        priceInr,
        originalPriceInr,
        validityDays,
        startAt,
        thumbnailUrl,
        isLive: false,
        viewsCount: c.current_students ?? 0,
        lessonsCount,
        quizzesCount,
      };
    })
  );

  coursesCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: mapped };
  return mapped;
}

export async function getWpCourseById(courseId: string): Promise<WpCourseSummary | null> {
  const list = await listWpCourses();
  return list.find((c) => c.id === courseId) ?? null;
}

export async function getWpCourseBySlug(slug: string): Promise<{
  course: WpCourseDetail;
  modules: WpModule[];
  lessons: WpLesson[];
} | null> {
  const cached = detailCache.get(slug);
  if (cached && cached.expiresAt > Date.now()) {
    return { course: cached.course, modules: cached.modules, lessons: cached.lessons };
  }

  const list = await listWpCourses();
  const summary = list.find((c) => c.slug.toLowerCase() === slug.toLowerCase());
  if (!summary) return null;

  const [editRes, settingsRes, currRes] = await Promise.all([
    wpFetch<RawCourseEditResponse>(`/wp-json/masterstudy-lms/v2/courses/${summary.id}/edit`).catch(
      () => ({}) as RawCourseEditResponse
    ),
    wpFetch<RawCourseSettingsResponse>(
      `/wp-json/masterstudy-lms/v2/courses/${summary.id}/settings`
    ).catch(() => ({}) as RawCourseSettingsResponse),
    wpFetch<RawCurriculumResponse>(
      `/wp-json/masterstudy-lms/v2/courses/${summary.id}/curriculum`
    ).catch(() => ({}) as RawCurriculumResponse),
  ]);

  const plainExcerpt = stripHtml(editRes.course?.excerpt);
  const plainContent = stripHtml(editRes.course?.content);
  const thumbnailUrl = settingsRes.course?.image?.url ?? summary.thumbnailUrl;
  const validityDays = settingsRes.course ? resolveValidityDays(settingsRes.course) : summary.validityDays;

  const course: WpCourseDetail = {
    ...summary,
    thumbnailUrl,
    validityDays,
    shortDescription: plainExcerpt || (plainContent ? plainContent.slice(0, 180) : summary.shortDescription),
    description: editRes.course?.content || null,
  };

  const modules: WpModule[] = (currRes.sections ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((s) => ({
      id: String(s.id),
      title: s.title?.trim() || 'Course Curriculum',
      sortOrder: s.order ?? 0,
    }));

  const lessons: WpLesson[] = (currRes.materials ?? [])
    .filter((m) => m.post_type === 'stm-lessons' || m.post_type === 'stm-quizzes')
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((m) => ({
      id: String(m.post_id),
      courseId: summary.id,
      moduleId: m.section_id ? String(m.section_id) : null,
      externalId: String(m.id),
      title: m.title || 'Untitled Lesson',
      durationLabel: null,
      sortOrder: m.order ?? 0,
      isFreePreview: Boolean(m.preview),
      videoProvider: null,
      videoRef: null,
      postType: m.post_type === 'stm-quizzes' ? 'stm-quizzes' : 'stm-lessons',
    }));

  setBoundedCache(detailCache, slug, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    course,
    modules,
    lessons,
  });

  return { course, modules, lessons };
}

export async function getWpLessonDetail(
  lessonId: string,
  postType: 'stm-lessons' | 'stm-quizzes' = 'stm-lessons'
): Promise<Partial<WpLesson> | null> {
  const cacheKey = `${postType}:${lessonId}`;
  const cached = lessonCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.lesson;
  }

  try {
    if (postType === 'stm-quizzes') {
      const res = await wpFetch<RawQuizDetailResponse>(
        `/wp-json/masterstudy-lms/v2/quizzes/${encodeURIComponent(lessonId)}`
      );
      const q = res.quiz;
      if (!q) return null;
      const quizQuestions: WpQuizQuestion[] = (q.questions ?? [])
        .map((item, idx) => {
          const answers = item.answers ?? [];
          const options = answers.map((a) => stripHtml(a.text) || '').filter(Boolean);
          const correctIndex = Math.max(
            0,
            answers.findIndex((a) => a.isTrue === true || a.isTrue === '1' || a.isTrue === 1)
          );
          return {
            id: String(item.id ?? idx + 1),
            prompt: stripHtml(item.question || item.title) || `Question ${idx + 1}`,
            options,
            correctIndex,
            explanation: stripHtml(item.question_explanation) || undefined,
          };
        })
        .filter((item) => item.options.length >= 2);

      const detail: Partial<WpLesson> = {
        id: String(q.id),
        title: q.title,
        quizQuestions,
      };
      setBoundedCache(lessonCache, cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, lesson: detail });
      return detail;
    }

    const res = await wpFetch<RawLessonDetailResponse>(
      `/wp-json/masterstudy-lms/v2/lessons/${encodeURIComponent(lessonId)}`
    );
    const l = res.lesson;
    if (!l) return null;

    let videoProvider: string | null = l.video_type ?? null;
    let videoRef: string | null = null;
    if (l.youtube_url) {
      videoProvider = 'youtube';
      videoRef = l.youtube_url;
    } else if (l.vimeo_url) {
      videoProvider = 'vimeo';
      videoRef = l.vimeo_url;
    } else if (l.video?.url) {
      videoProvider = 'mp4';
      videoRef = l.video.url;
    } else if (l.external_url) {
      videoProvider = 'external';
      videoRef = l.external_url;
    } else if (l.embed_ctx) {
      videoProvider = 'embed';
      videoRef = l.embed_ctx;
    }

    const rawFiles = [...(l.files ?? []), ...(l.pdf_file ?? [])];
    const files: WpCourseFile[] = rawFiles
      .filter((f) => Boolean(f.url))
      .map((f, idx) => ({
        id: String(f.id ?? idx + 1),
        title: f.label || f.title || `Attachment ${idx + 1}`,
        url: f.url as string,
      }));

    const detail: Partial<WpLesson> = {
      id: String(l.id),
      title: l.title,
      durationLabel: l.duration ?? null,
      isFreePreview: Boolean(l.preview),
      videoProvider,
      videoRef,
      contentHtml: l.content || null,
      files,
    };

    setBoundedCache(lessonCache, cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, lesson: detail });
    return detail;
  } catch {
    return null;
  }
}
