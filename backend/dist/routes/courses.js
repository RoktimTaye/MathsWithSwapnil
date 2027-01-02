import { and, eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { courseSettings, enrollments } from '../db/schema.js';
import { getOptionalUser } from '../lib/auth.js';
import { sendJson } from '../lib/http.js';
import { getWpCourseBySlug, getWpLessonDetail, listWpCourses, } from '../lib/wordpress.js';
const WP_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SLUG_RE = /^[a-z0-9-]+$/i;
async function hasCourseAccess(user, courseId) {
    if (!user)
        return false;
    if (user.role === 'admin')
        return true;
    const db = getDb(false);
    const rows = await db
        .select({ id: enrollments.id, currentPeriodEnd: enrollments.currentPeriodEnd })
        .from(enrollments)
        .where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, courseId), eq(enrollments.status, 'active')))
        .limit(1);
    const row = rows[0];
    if (!row)
        return false;
    if (row.currentPeriodEnd && row.currentPeriodEnd.getTime() <= Date.now()) {
        return false;
    }
    return true;
}
export async function handleCoursesRoute(req, res, method, pathname) {
    if (method !== 'GET')
        return false;
    if (pathname === '/api/courses') {
        const list = await listWpCourses();
        const db = getDb(false);
        const settingsRows = await db
            .select({ courseId: courseSettings.courseId, enrollEnabled: courseSettings.enrollEnabled })
            .from(courseSettings);
        const settingsMap = new Map(settingsRows.map((r) => [r.courseId, r.enrollEnabled]));
        sendJson(res, 200, {
            courses: list.map((c) => ({
                ...c,
                enrollEnabled: settingsMap.get(c.id) ?? true,
            })),
        });
        return true;
    }
    const courseMatch = /^\/api\/courses\/([^/]+)$/.exec(pathname);
    if (courseMatch) {
        const slug = courseMatch[1];
        if (!slug || !SLUG_RE.test(slug)) {
            sendJson(res, 404, { error: 'Course not found' });
            return true;
        }
        const detail = await getWpCourseBySlug(slug);
        if (!detail) {
            sendJson(res, 404, { error: 'Course not found' });
            return true;
        }
        const user = await getOptionalUser(req);
        const enrolled = await hasCourseAccess(user, detail.course.id);
        const db = getDb(false);
        const [setting] = await db
            .select({ enrollEnabled: courseSettings.enrollEnabled })
            .from(courseSettings)
            .where(eq(courseSettings.courseId, detail.course.id))
            .limit(1);
        const enrollEnabled = setting ? setting.enrollEnabled : true;
        const safeLessons = detail.lessons.map((lesson) => ({
            id: lesson.id,
            moduleId: lesson.moduleId,
            externalId: lesson.externalId,
            title: lesson.title,
            durationLabel: lesson.durationLabel,
            sortOrder: lesson.sortOrder,
            isFreePreview: lesson.isFreePreview,
            postType: lesson.postType,
            ...(enrolled || lesson.isFreePreview
                ? { videoProvider: lesson.videoProvider, videoRef: lesson.videoRef }
                : {}),
        }));
        sendJson(res, 200, {
            course: { ...detail.course, enrollEnabled },
            enrolled,
            modules: detail.modules,
            lessons: safeLessons,
        });
        return true;
    }
    const lessonMatch = /^\/api\/courses\/([^/]+)\/lessons\/([^/]+)$/.exec(pathname);
    if (lessonMatch) {
        const slug = lessonMatch[1];
        const lessonId = lessonMatch[2];
        if (!slug || !SLUG_RE.test(slug) || !lessonId || !WP_ID_RE.test(lessonId)) {
            sendJson(res, 404, { error: 'Lesson not found' });
            return true;
        }
        const detail = await getWpCourseBySlug(slug);
        const baseLesson = detail?.lessons.find((l) => l.id === lessonId);
        if (!detail || !baseLesson) {
            sendJson(res, 404, { error: 'Lesson not found' });
            return true;
        }
        if (!baseLesson.isFreePreview) {
            const user = await getOptionalUser(req);
            if (!user) {
                sendJson(res, 401, { error: 'Authentication required' });
                return true;
            }
            if (!(await hasCourseAccess(user, detail.course.id))) {
                sendJson(res, 403, { error: 'Enrollment required' });
                return true;
            }
        }
        const wpLesson = await getWpLessonDetail(lessonId, baseLesson.postType);
        sendJson(res, 200, {
            lesson: {
                ...baseLesson,
                ...(wpLesson ?? {}),
            },
        });
        return true;
    }
    return false;
}
