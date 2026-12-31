# Executable Checklist: Per-Course Start Date & Exact-Time Validity

## Goal
Implement owner-configured per-course duration (`validityDays`) and start date (`startAt`) so that:
- **Early buyers** (`purchasedAt < courseStartAt`): access runs from `courseStartAt` to `courseStartAt + validityDays × 24h`.
- **On/after start buyers** (`purchasedAt >= courseStartAt`): access runs from exact `purchasedAt` to `purchasedAt + validityDays × 24h` (same time-of-day as purchase).
- **Renewals** (existing `currentPeriodEnd > max(now, courseStartAt)`): extend from existing `currentPeriodEnd` by `validityDays × 24h`.

---

## 1. Data Source (WordPress / Course Model)
- [ ] Add `validityDays` (integer, `1..3650`) field per course for the owner to configure.
- [ ] Add `startAt` (ISO-8601 UTC timestamp, e.g. `2027-01-15T04:30:00Z`) field per course (nullable for evergreen/always-open courses).
- [ ] Confirm `backend/src/lib/wordpress.ts` parses and returns both `validityDays: number | null` and `startAt: Date | null` on `getWpCourseById`, `getWpCourseBySlug`, and `listWpCourses`.

## 2. Backend Validity Calculation (`backend/src/routes/payments.ts`)
- [ ] Update `nextPeriodEnd` to accept `courseStartAt: Date | null`:
  ```ts
  function nextPeriodEnd(
    current: Date | null,
    now: Date,
    validityDays: number,
    courseStartAt: Date | null
  ): Date {
    const safeDays =
      Number.isInteger(validityDays) && validityDays >= 1 && validityDays <= 3650
        ? validityDays
        : DEFAULT_VALIDITY_DAYS;

    // Early buyer: start counting from courseStartAt; otherwise from exact purchase time (now)
    const effectiveStart =
      courseStartAt && courseStartAt.getTime() > now.getTime()
        ? courseStartAt.getTime()
        : now.getTime();

    // Renewal: extend from existing expiry if it is already beyond effectiveStart
    const base =
      current && current.getTime() > effectiveStart
        ? current.getTime()
        : effectiveStart;

    return new Date(base + safeDays * DAY_MS);
  }
  ```
- [ ] Pass `wpCourse?.startAt ?? null` into `nextPeriodEnd(...)` inside `captureAndExtendEnrollment`.
- [ ] Return `currentPeriodEnd` (ISO timestamp) in the payment verification response so the UI can display the exact expiry date & time.

## 3. Database & Access Enforcement
- [ ] Verify `enrollments.current_period_end` uses `timestamptz` (already configured in `backend/src/db/schema.ts`).
- [ ] Confirm `hasCourseAccess` in `backend/src/routes/courses.ts` compares `currentPeriodEnd.getTime() <= Date.now()` (exact millisecond check, already in place).
- [ ] Decide whether early buyers should be allowed to preview free lessons before `courseStartAt` (currently allowed; paid lessons remain gated by `hasCourseAccess`).

## 4. Admin / Owner Controls (Optional if not using WordPress UI)
- [ ] Ensure the owner can update `validityDays` and `startAt` per course in WordPress (or add an admin-only `PATCH /api/admin/courses/:id` endpoint guarded by `requireRole(req, 'admin')`).
- [ ] Log any change to `validityDays` or `startAt` in `audit_log` (does not retroactively shorten already-paid enrollments).

## 5. Frontend Display
- [ ] Show each course's configured duration (`validityDays` days) and `startAt` date/time (in the user's local timezone, e.g., IST).
- [ ] For pre-start courses, show: *"Access runs for {validityDays} days starting {startAt}."*
- [ ] For started/evergreen courses, show: *"Access runs for {validityDays} days from the exact time of purchase."*
- [ ] On the student dashboard / course player, display the exact `currentPeriodEnd` timestamp.

## 6. Verification Test Cases
- [ ] **Early buyer:** Set `startAt` to 5 days in the future and `validityDays = 45`. Purchase today → verify `currentPeriodEnd === startAt + 45 days` (exact time match).
- [ ] **Start-day buyer:** Set `startAt` to today (already passed) and `validityDays = 30`. Purchase at `T` → verify `currentPeriodEnd === T + 30 days` (exact time-of-day match).
- [ ] **Late buyer:** Set `startAt` to 10 days ago and `validityDays = 60`. Purchase at `T` → verify `currentPeriodEnd === T + 60 days`.
- [ ] **Evergreen course:** Set `startAt = null`, `validityDays = 15`. Purchase at `T` → verify `currentPeriodEnd === T + 15 days`.
- [ ] **Renewal (active):** Active user with `currentPeriodEnd = E` re-purchases a 30-day course → verify new `currentPeriodEnd === E + 30 days`.
- [ ] **Expiry check:** Manually set `currentPeriodEnd` to 1 minute in the past → verify `GET /api/courses/:slug/lessons/:id` returns `403 Enrollment required`.
