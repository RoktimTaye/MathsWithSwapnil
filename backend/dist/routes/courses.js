import { and, asc, eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { courses, enrollments, lessons, modules } from '../db/schema.js';
import { getOptionalUser } from '../lib/auth.js';
import { sendJson } from '../lib/http.js';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9-]+$/i;
async function hasCourseAccess(user, courseId) {
    if (!user)
        return false;
    if (user.role === 'admin')
        return true;
    const db = getDb(false);
    const rows = await db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, courseId), eq(enrollments.status, 'active')))
        .limit(1);
    return rows.length > 0;
}
export async function handleCoursesRoute(req, res, method, pathname) {
    if (method !== 'GET')
        return false;
    if (pathname === '/api/courses') {
        const db = getDb(false);
        const list = await db
            .select({
            id: courses.id,
            slug: courses.slug,
            title: courses.title,
            category: courses.category,
            tag: courses.tag,
            format: courses.format,
            shortDescription: courses.shortDescription,
            instructor: courses.instructor,
            priceInr: courses.priceInr,
            originalPriceInr: courses.originalPriceInr,
            thumbnailUrl: courses.thumbnailUrl,
            isLive: courses.isLive,
            viewsCount: courses.viewsCount,
        })
            .from(courses)
            .where(eq(courses.isPublished, true))
            .orderBy(asc(courses.sortOrder));
        sendJson(res, 200, { courses: list });
        return true;
    }
    const courseMatch = /^\/api\/courses\/([^/]+)$/.exec(pathname);
    if (courseMatch) {
        const slug = courseMatch[1];
        if (!slug || !SLUG_RE.test(slug)) {
            sendJson(res, 404, { error: 'Course not found' });
            return true;
        }
        const db = getDb(false);
        const courseRows = await db
            .select({
            id: courses.id,
            slug: courses.slug,
            title: courses.title,
            category: courses.category,
            tag: courses.tag,
            format: courses.format,
            shortDescription: courses.shortDescription,
            description: courses.description,
            instructor: courses.instructor,
            priceInr: courses.priceInr,
            originalPriceInr: courses.originalPriceInr,
            thumbnailUrl: courses.thumbnailUrl,
            isLive: courses.isLive,
            viewsCount: courses.viewsCount,
        })
            .from(courses)
            .where(and(eq(courses.slug, slug), eq(courses.isPublished, true)))
            .limit(1);
        const course = courseRows[0];
        if (!course) {
            sendJson(res, 404, { error: 'Course not found' });
            return true;
        }
        const user = await getOptionalUser(req);
        const enrolled = await hasCourseAccess(user, course.id);
        const [courseModules, courseLessons] = await Promise.all([
            db
                .select({
                id: modules.id,
                title: modules.title,
                sortOrder: modules.sortOrder,
            })
                .from(modules)
                .where(eq(modules.courseId, course.id))
                .orderBy(asc(modules.sortOrder)),
            db
                .select({
                id: lessons.id,
                moduleId: lessons.moduleId,
                externalId: lessons.externalId,
                title: lessons.title,
                durationLabel: lessons.durationLabel,
                sortOrder: lessons.sortOrder,
                isFreePreview: lessons.isFreePreview,
                videoProvider: lessons.videoProvider,
                videoRef: lessons.videoRef,
            })
                .from(lessons)
                .where(and(eq(lessons.courseId, course.id), eq(lessons.isPublished, true)))
                .orderBy(asc(lessons.sortOrder)),
        ]);
        const safeLessons = courseLessons.map((lesson) => ({
            id: lesson.id,
            moduleId: lesson.moduleId,
            externalId: lesson.externalId,
            title: lesson.title,
            durationLabel: lesson.durationLabel,
            sortOrder: lesson.sortOrder,
            isFreePreview: lesson.isFreePreview,
            ...(enrolled || lesson.isFreePreview
                ? { videoProvider: lesson.videoProvider, videoRef: lesson.videoRef }
                : {}),
        }));
        sendJson(res, 200, {
            course,
            enrolled,
            modules: courseModules,
            lessons: safeLessons,
        });
        return true;
    }
    const lessonMatch = /^\/api\/courses\/([^/]+)\/lessons\/([^/]+)$/.exec(pathname);
    if (lessonMatch) {
        const slug = lessonMatch[1];
        const lessonId = lessonMatch[2];
        if (!slug || !SLUG_RE.test(slug) || !lessonId || !UUID_RE.test(lessonId)) {
            sendJson(res, 404, { error: 'Lesson not found' });
            return true;
        }
        const db = getDb(false);
        const rows = await db
            .select({
            id: lessons.id,
            courseId: lessons.courseId,
            moduleId: lessons.moduleId,
            externalId: lessons.externalId,
            title: lessons.title,
            durationLabel: lessons.durationLabel,
            sortOrder: lessons.sortOrder,
            isFreePreview: lessons.isFreePreview,
            videoProvider: lessons.videoProvider,
            videoRef: lessons.videoRef,
        })
            .from(lessons)
            .innerJoin(courses, eq(lessons.courseId, courses.id))
            .where(and(eq(courses.slug, slug), eq(courses.isPublished, true), eq(lessons.id, lessonId), eq(lessons.isPublished, true)))
            .limit(1);
        const lesson = rows[0];
        if (!lesson) {
            sendJson(res, 404, { error: 'Lesson not found' });
            return true;
        }
        if (!lesson.isFreePreview) {
            const user = await getOptionalUser(req);
            if (!user) {
                sendJson(res, 401, { error: 'Authentication required' });
                return true;
            }
            if (!(await hasCourseAccess(user, lesson.courseId))) {
                sendJson(res, 403, { error: 'Enrollment required' });
                return true;
            }
        }
        sendJson(res, 200, { lesson });
        return true;
    }
    return false;
}
