import type { Subject } from '@/content/site';
import { API_URL, type BackendCourse, type BackendLesson, type BackendModule } from '@/lib/api';

const FALLBACK_COURSE_IMAGE = '/images/course-adre-real.jpg';

export function mapBackendCourseToSubject(
  course: BackendCourse,
  index = 0,
  modules: BackendModule[] = [],
  lessons: BackendLesson[] = []
): Subject {
  const originalPrice =
    course.originalPriceInr && course.originalPriceInr > course.priceInr
      ? course.originalPriceInr
      : course.priceInr;

  const moduleTitles =
    lessons.length > 0
      ? lessons.map((l) => l.title)
      : modules.length > 0
        ? modules.map((m) => m.title)
        : ['Course Curriculum'];

  const summary =
    course.shortDescription?.trim() ||
    `${course.lessonsCount ?? lessons.length} lessons by ${course.instructor || 'Swapnil Boruah'}`;

  return {
    slug: course.slug,
    number: String(index + 1).padStart(2, '0'),
    name: course.title,
    category: course.category || 'Mathematics',
    tag: course.tag || 'Course',
    format: course.format || 'Video Course',
    isLive: Boolean(course.isLive),
    price: course.priceInr,
    originalPrice,
    validityDays: course.validityDays,
    startAt: course.startAt ?? null,
    students: undefined,
    views: course.viewsCount ?? 0,
    order: index + 1,
    image: course.thumbnailUrl || FALLBACK_COURSE_IMAGE,
    alt: `${course.title} — ${course.instructor || 'Swapnil Boruah'}`,
    detail: summary,
    focus: course.category || 'Mathematics',
    overview: summary,
    modules: moduleTitles
  };
}

const BACKEND_FETCH_TIMEOUT_MS = 10000;

export async function fetchCoursesFromBackend(): Promise<Subject[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/api/courses`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { courses?: BackendCourse[] };
    return (data.courses ?? []).map((c, idx) => mapBackendCourseToSubject(c, idx));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCourseDetailFromBackend(slug: string): Promise<{
  subject: Subject;
  enrolled: boolean;
  enrollEnabled: boolean;
  modules: BackendModule[];
  lessons: BackendLesson[];
  descriptionHtml: string | null;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/api/courses/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Failed to fetch course (${res.status})`);
    }
    const data = (await res.json()) as {
      course?: BackendCourse;
      enrolled?: boolean;
      modules?: BackendModule[];
      lessons?: BackendLesson[];
    };
    if (!data?.course) {
      throw new Error('Invalid course payload from backend');
    }
    const modules = data.modules ?? [];
    const lessons = data.lessons ?? [];
    return {
      subject: mapBackendCourseToSubject(data.course, 0, modules, lessons),
      enrolled: Boolean(data.enrolled),
      enrollEnabled: data.course.enrollEnabled !== false,
      modules,
      lessons,
      descriptionHtml: data.course.description ?? null
    };
  } finally {
    clearTimeout(timer);
  }
}
