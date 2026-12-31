# Final Frontend Handoff Document (2026-12-31)

**Backend build status:** `npm --prefix backend run build` (`tsc`) passed with 0 errors.  
This is the single consolidated doc covering all backend changes, Neon Console setup, database separation, and exact frontend adjustments required.

---

## 1. Per-Course Start Date & Exact-Time Validity (Implemented in Backend)

### Backend Changes Made
- **`backend/src/lib/wordpress.ts`**
  - Added `startAt: string | null` (ISO-8601 UTC timestamp, or `null` for evergreen/always-open courses) to `WpCourseSummary`.
  - Reads `settings.course?.start_date` from WordPress and safely normalizes valid timestamps to UTC ISO-8601 strings (missing/invalid values become `null`).
- **`backend/src/routes/payments.ts`**
  - Updated `nextPeriodEnd(current, now, validityDays, courseStartAt)` inside `captureAndExtendEnrollment`:
    - **Early buyer** (`purchasedAt < courseStartAt`): validity starts at `courseStartAt` and ends at `courseStartAt + validityDays × 24h` (exact start/end timing).
    - **On/after start or evergreen** (`purchasedAt >= courseStartAt` or `startAt === null`): validity starts at exact purchase time (`now`) and ends at `now + validityDays × 24h` (exact same time-of-day as purchase).
    - **Renewal** (existing `currentPeriodEnd > effectiveStart`): extends from the existing `currentPeriodEnd` by `validityDays × 24h`.
    - `validityDays` is safely clamped to `1..3650` days (falls back to `30` if unset/invalid).

### Frontend Adjustments Required
- Read `course.startAt` (`string | null`) and `course.validityDays` (`number`) from `/api/courses` and `/api/courses/:slug`.
- Display duration & start timing in the user's local timezone (e.g., IST):
  - If `startAt` is in the future: *"Access runs for `{validityDays}` days starting `{formattedStartAt}`."*
  - If `startAt` is `null` or already passed: *"Access runs for `{validityDays}` days from the exact time of purchase."*
- Display the student's exact `currentPeriodEnd` date & time in the dashboard/course player.

---

## 2. Neon Auth: Email & Password + Email OTP Password Reset

### Neon Console Status (Completed)
- **Sign-up with Email:** ON
- **Sign-in with Email:** ON
- **Google OAuth:** Enabled (`Shared keys` for dev; replace with own credentials before production)
- **Email Provider:** Shared SMTP (`auth@mail.myneon.app`) active for OTP testing
- **Allow Localhost:** ON
- **Before production (Neon Console only, no code changes needed):**
  1. Turn **ON** **Revoke sessions on password reset**.
  2. Add production/preview frontend URLs under **Domains**.
  3. Replace Google **Shared keys** with your own OAuth credentials.
  4. Click **Configure email provider** to connect a custom SMTP provider.

### Existing Backend Rate Limits (Unchanged)
`backend/src/routes/auth.ts` enforces:
- `POST /api/auth/forgot-password`: **5 requests / IP / 15 min**
- `POST /api/auth/reset-password`: **10 requests / IP / 15 min**

*(Note: Neon Auth OTP calls go directly from the browser to Neon Auth and bypass `backend/src/routes/auth.ts`.)*

### Frontend Implementation Required

1. **Install & configure `.env.local`:**
   ```bash
   npm install @neon/auth
   ```
   ```env
   NEXT_PUBLIC_NEON_AUTH_URL=https://<your-branch-host>/neondb/auth
   ```
   *(Do **not** install bare `better-auth/client` or pass a `plugins` option. Only expose `NEXT_PUBLIC_NEON_AUTH_URL`.)*

2. **Auth client (`src/lib/auth-client.ts`):**
   ```ts
   import { createAuthClient } from "@neon/auth";

   export const authClient = createAuthClient(
     process.env.NEXT_PUBLIC_NEON_AUTH_URL!
   );
   ```

3. **Validation helpers (`src/lib/auth-validation.ts`):**
   ```ts
   export const normalizeEmail = (value: string) => value.trim().toLowerCase();

   export function validateEmail(email: string): string | null {
     if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
       return "Enter a valid email address.";
     }
     return null;
   }

   export function validatePassword(password: string): string | null {
     if (password.length < 8 || password.length > 128) {
       return "Password must be between 8 and 128 characters.";
     }
     return null;
   }
   ```

4. **Sign-Up / Sign-In handlers (alongside Google button):**
   ```ts
   // Sign Up
   export async function handleSignUp(email: string, password: string, name: string) {
     const cleanEmail = normalizeEmail(email);
     const cleanName = name.trim();
     const err =
       (cleanName.length < 2 ? "Enter your full name." : null) ||
       validateEmail(cleanEmail) ||
       validatePassword(password);
     if (err) return { error: err };

     const { error } = await authClient.signUp.email({ email: cleanEmail, password, name: cleanName });
     if (error) return { error: error.message || "Could not create account." };
     return { error: null };
   }

   // Sign In
   export async function handleSignIn(email: string, password: string) {
     const cleanEmail = normalizeEmail(email);
     const err = validateEmail(cleanEmail) || (!password ? "Enter your password." : null);
     if (err) return { error: err };

     const { error } = await authClient.signIn.email({ email: cleanEmail, password });
     if (error) return { error: "Invalid email or password." }; // generic to prevent enumeration
     return { error: null };
   }
   ```

5. **Forgot Password (Send OTP with 60s cooldown):**
   ```ts
   const RESEND_COOLDOWN_MS = 60_000;

   export async function handleSendOtp(email: string, lastSentAt: number) {
     if (Date.now() - lastSentAt < RESEND_COOLDOWN_MS) {
       return { error: "Please wait before requesting another code.", sent: false };
     }
     const cleanEmail = normalizeEmail(email);
     const err = validateEmail(cleanEmail);
     if (err) return { error: err, sent: false };

     await authClient.emailOtp.sendVerificationOtp({
       email: cleanEmail,
       type: "forget-password",
     });

     return { error: null, sent: true, email: cleanEmail }; // generic success state
   }
   ```

6. **Reset Password (Verify OTP + New Password):**
   ```ts
   export async function handleResetPassword(email: string, otp: string, newPassword: string) {
     const cleanEmail = normalizeEmail(email);
     const cleanOtp = otp.trim();
     const err =
       validateEmail(cleanEmail) ||
       (!/^\d{4,8}$/.test(cleanOtp) ? "Enter the numeric code from your email." : null) ||
       validatePassword(newPassword);
     if (err) return { error: err };

     const { error } = await authClient.emailOtp.resetPassword({
       email: cleanEmail,
       otp: cleanOtp,
       password: newPassword,
     });

     if (error) return { error: "Invalid or expired code." };
     return { error: null };
   }
   ```

---

## 3. Database Separation Audit (Neon vs. WordPress)

- **WordPress only (not duplicated in Neon):** Courses, modules/sections, lessons, quizzes, and quiz questions.
- **Neon active tables (10):** `profiles`, `sessions`, `password_reset_tokens`, `contact_submissions`, `orders`, `payments`, `enrollments`, `webhook_events`, `audit_log`, `course_notes`.
- **Neon unused tables (3 — candidates for cleanup when confirmed):** `questions` (redundant with WordPress), `attempts` (future quiz grading), `course_messages` (future Course Messenger).

---

## 4. Final QA Checklist

- [ ] Sign up with email + password, sign out, sign back in, and confirm session persists across reload.
- [ ] Trigger Forgot Password, confirm OTP arrives from `auth@mail.myneon.app`, verify 60s resend cooldown.
- [ ] Confirm invalid OTP shows a generic error; valid OTP updates password and rejects the old password.
- [ ] Confirm course page displays `validityDays` and `startAt` (in local timezone).
- [ ] Verify early purchase (`now < startAt`) expires at `startAt + validityDays × 24h`, and late/evergreen purchase expires at `now + validityDays × 24h` (exact time-of-day match).
- [ ] Verify expired enrollment returns `403 Enrollment required` for paid lessons.
