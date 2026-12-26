import { config } from 'dotenv';
config({ path: '.env.local' });
config();
import { eq, sql } from 'drizzle-orm';
import { getDb } from './index.js';
import { courses, lessons, modules } from './schema.js';
const adreLessons = [
    { id: 'c13', number: 1, title: 'Class 13 | Algebra - 7 (Quadratic Equations Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h', isFreePreview: true },
    { id: 'c12', number: 2, title: 'Class 12 | Algebra - 6 (Polynomials Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 30m', isFreePreview: true },
    { id: 'c11', number: 3, title: 'Class 11 | Algebra - 5 (Polynomials Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: 'Video lesson' },
    { id: 'c10', number: 4, title: 'Class 10 | Algebra - 4 (Factorization) | Basic Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
    { id: 'c9', number: 5, title: 'Class 9 | Algebra - 3 (Factorization by Middle Term Splitting) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
    { id: 'c8', number: 6, title: 'Class 8 | Algebra - 2 (Factorization) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
    { id: 'c7', number: 7, title: 'Class 7 | Number System and Basics of Algebra (Algebra - 1) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: 'Video lesson' },
    { id: 'c6', number: 8, title: 'Class 6 | Number System & Classification of Numbers - 6 (MCQ Practice) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
    { id: 'c5', number: 9, title: 'Class 5 | Number System & Classification of Numbers - 5 (MCQ Practice) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
    { id: 'c4', number: 10, title: 'Class 4 | Number System & Classification of Numbers - 4 (Divisibility Rules) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 30m' },
    { id: 'c3', number: 11, title: 'Class 3 | Number System & Classification of Numbers - 3 (Rational Numbers & Factors and Multiples) | Swapnil Sir', duration: 'Video lesson' },
    { id: 'c2', number: 12, title: 'Class 2 | Number System & Classification of Numbers - 2 (Divisibility Rules) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: 'Video lesson' },
    { id: 'c1', number: 13, title: 'Class 1 | Number System & Classification of Numbers - 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: 'Video lesson' },
    { id: 'c14', number: 14, title: 'Class 14 | Algebra - 8 (Quadratic Equations Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 30m' },
    { id: 'c15', number: 15, title: 'Class 15 | Algebra - 8 (MCQ Solving) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 23m' },
    { id: 'c16', number: 16, title: 'Class 16 | Algebra - 9 (MCQ Solving) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '2h 7m' },
    { id: 'c17', number: 17, title: 'Class 17 | Algebra - 10 (MCQ Solving) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 21m' },
    { id: 'c18', number: 18, title: 'Class 18 | Algebra - 11 (AP Series - 1 Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 38m' },
    { id: 'c19', number: 19, title: 'Class 19 | Algebra - 12 (AP Series - 2 Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 19m' },
    { id: 'c20', number: 20, title: 'Class 20 | Algebra - 13 (AP Series - 3 Class 10) | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 8m' },
    { id: 'c21', number: 21, title: 'Class 21 | PYQ Solving | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 40m' },
    { id: 'c22', number: 22, title: 'Class 22 | PYQ Solving | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 28m' },
    { id: 'c23', number: 23, title: 'Class 23 | PYQ Solving | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 8m' },
    { id: 'c24', number: 24, title: 'Class 24 | (Profit, Loss, SI, CI) Comparing Quantities Class 8 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 3m' },
    { id: 'c25', number: 25, title: 'Class 25 | (Compound Interest) Comparing Quantities Class 8 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: 'Video lesson' },
    { id: 'c26', number: 26, title: 'Class 26 | MCQ Module 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 18m' },
    { id: 'c27', number: 27, title: 'Class 27 | MCQ Module 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 11m' },
    { id: 'c28', number: 28, title: 'Class 28 | Doubt Solving Module - 4 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
    { id: 'c29', number: 29, title: 'Class 29 | SP & CP Problems - Module 2 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 9m' },
    { id: 'c30', number: 30, title: 'Class 30 | SP & CP Problems - Module 2 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '52m' },
    { id: 'c31', number: 31, title: 'Class 31 | Profit & Loss Question Practice from S Chand - Part 1 | Swapnil Sir', duration: '1h 36m' },
    { id: 'c32', number: 32, title: 'Class 32 | Profit & Loss Question Practice from S Chand - Part 2 | Swapnil Sir', duration: '1h 32m' },
    { id: 'c33', number: 33, title: 'Class 33 | Profit & Loss Question Practice from S Chand - Part 3 | Swapnil Sir', duration: '1h 9m' },
    { id: 'c34', number: 34, title: 'Class 34 | Ratio & Proportion Part - 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 33m' },
    { id: 'c35', number: 35, title: 'Class 35 | Ratio & Proportion Part - 2 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '57m' },
    { id: 'c36', number: 36, title: 'Class 36 | Ratio & Proportion Part - 3 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 27m' },
    { id: 'c37', number: 37, title: 'Class 37 | Geometry Basics - 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 10m' },
    { id: 'c38', number: 38, title: 'Class 38 | Geometry Basics - 2 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '34m' },
    { id: 'c39', number: 39, title: 'Class 39 | MCQ Discussion | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '2h 2m' },
    { id: 'c40', number: 40, title: 'Class 40 | Lines & Angles | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 10m' },
    { id: 'c41', number: 41, title: 'Class 41 | Triangles - 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '57m' },
    { id: 'c42', number: 42, title: 'Class 42 | Triangles - 2 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '55m' },
    { id: 'c43', number: 43, title: 'Class 43 | PYQ from Triangles | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '51m' },
    { id: 'c44', number: 44, title: 'Class 44 | Parallelogram & Circles Basics | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '49m' },
    { id: 'c45', number: 45, title: 'Class 45 | SSC Questions from Geometry | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 6m' },
    { id: 'c46', number: 46, title: 'Class 46 | Areas Related to Circle | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '51m' },
    { id: 'c47', number: 47, title: 'Class 47 | Surface Area and Volume - Basics | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '51m' },
    { id: 'c48', number: 48, title: 'Class 48 | Sums from Surface Area and Volume | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 15m' },
    { id: 'c49', number: 49, title: 'Class 49 | Sums from Surface Area and Volume | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 7m' },
    { id: 'c50', number: 50, title: 'Class 50 | Sums from Surface Area and Volume | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 10m' },
    { id: 'c51', number: 51, title: 'Class 51 | Partnership Problems - 1 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h 5m' },
    { id: 'c52', number: 52, title: 'Class 52 | Partnership Problems - 2 | Basics Maths Class for ADRE 3.0 | Swapnil Sir', duration: '1h' },
];
async function seed() {
    const db = getDb(true);
    const [course] = await db
        .insert(courses)
        .values({
        slug: 'adre',
        title: 'ADRE Maths Course',
        category: 'Maths',
        tag: 'Exam track',
        format: 'Live & Recorded',
        shortDescription: 'Build speed and confidence for Assam Direct Recruitment.',
        description: 'Designed specifically around Assam Direct Recruitment maths topics. Every chapter starts from the core concept before building speed through timed practice sets and exam-style mock tests.',
        instructor: 'Swapnil Boruah',
        priceInr: 499,
        originalPriceInr: 699,
        thumbnailUrl: '/images/course-adre-real.jpg',
        isLive: true,
        isPublished: true,
        viewsCount: 410,
        sortOrder: 4,
    })
        .onConflictDoUpdate({
        target: courses.slug,
        set: {
            title: 'ADRE Maths Course',
            priceInr: 499,
            originalPriceInr: 699,
            isLive: true,
            isPublished: true,
            updatedAt: sql `now()`,
        },
    })
        .returning();
    if (!course) {
        throw new Error('Failed to upsert ADRE Maths Course.');
    }
    const [moduleRow] = await db
        .insert(modules)
        .values({
        courseId: course.id,
        title: 'ADRE Basic Mathematics Class',
        sortOrder: 1,
    })
        .onConflictDoUpdate({
        target: [modules.courseId, modules.title],
        set: { sortOrder: 1 },
    })
        .returning();
    if (!moduleRow) {
        throw new Error('Failed to upsert ADRE Basic Mathematics Class module.');
    }
    for (const lesson of adreLessons) {
        const isFreePreview = Boolean('isFreePreview' in lesson && lesson.isFreePreview);
        await db
            .insert(lessons)
            .values({
            moduleId: moduleRow.id,
            courseId: course.id,
            externalId: lesson.id,
            title: lesson.title,
            durationLabel: lesson.duration,
            sortOrder: lesson.number,
            isFreePreview,
            videoProvider: isFreePreview ? 'youtube' : 'bunny',
            isPublished: true,
        })
            .onConflictDoUpdate({
            target: [lessons.courseId, lessons.externalId],
            set: {
                moduleId: moduleRow.id,
                title: lesson.title,
                durationLabel: lesson.duration,
                sortOrder: lesson.number,
                isFreePreview,
                videoProvider: isFreePreview ? 'youtube' : 'bunny',
                isPublished: true,
            },
        });
    }
    const seededLessons = await db
        .select({ id: lessons.id })
        .from(lessons)
        .where(eq(lessons.courseId, course.id));
    console.log(`Seed complete: course="${course.slug}", module="${moduleRow.title}", lessons=${seededLessons.length}`);
}
seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
