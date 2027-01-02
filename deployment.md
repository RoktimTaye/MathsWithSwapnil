# Maths With Swapnil — Updates & Production Deployment Guide

This document summarizes all recent backend/frontend additions and provides the step-by-step production deployment checklist for **Vercel (Frontend)** and **Render / Railway (Backend)**.

> **Branch Policy:** Keep `dev-frontend` and `dev-backend` separate — **never merge** them, and **never commit** `.env*` or Google service-account JSON files.

---

## 1. What Was Added & Updated

### Backend (`dev-backend`)
- **2-Way Discord Course Messenger**
  - [`backend/src/lib/discord-messenger.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/lib/discord-messenger.ts): Connects on server startup (`startDiscordBot()`), auto-creates a `Course Doubts` category, per-course text channels, and per-student threads (`Name (email)`). Forwards student doubts to Discord and syncs admin replies from Discord threads back into Neon `course_messages`.
  - [`backend/src/db/schema.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/db/schema.ts): Added `discord_threads` table (`course_id`, `student_id`, `channel_id`, `thread_id`, `created_at`).
  - [`backend/src/routes/messages.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/routes/messages.ts): Triggers `forwardStudentMessageToDiscord(...)` when students post messages.
  - [`backend/src/server.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/server.ts): Starts `startDiscordBot()` on boot (safe no-op when `DISCORD_BOT_TOKEN` / `DISCORD_GUILD_ID` are unset).
- **6-Digit Email OTP Password Reset (Brevo / SMTP)**
  - [`backend/src/lib/mailer.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/lib/mailer.ts): Nodemailer SMTP transport (`sendPasswordResetOtpEmail`) with clean centered OTP email template.
  - [`backend/src/routes/auth.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/routes/auth.ts):
    - `POST /api/auth/forgot-password`: Returns `200` with a generic message (`If an account exists with this email, a 6-digit reset OTP has been sent.`) even for unregistered emails (avoiding account enumeration); for registered accounts, invalidates old OTPs, generates a 6-digit OTP (15-min TTL), and emails it.
    - `POST /api/auth/verify-reset-otp`: Validates `{ email, otp }` without consuming the token so the UI can auto-verify as soon as 6 digits are entered.
    - `POST /api/auth/reset-password`: Verifies `{ email, otp, password }`, updates `passwordHash`, marks OTP used, and revokes old sessions.
    - `POST /api/auth/login`: Returns `401` (`Invalid email or password.`) for both unregistered emails and wrong passwords.
  - [`backend/src/env.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/env.ts): Added optional `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.
- **Google OAuth Auto-Registration**
  - [`backend/src/routes/auth.ts`](https://github.com/RoktimTaye/MathsWithSwapnil/blob/dev-backend/backend/src/routes/auth.ts) (`/api/auth/google/callback`): Automatically registers new verified Google users into Neon `profiles` and logs returning users in.
- **Private Google Drive PDF Notes**
  - Server-side PDF rendering with email/date watermarking, per-course uploads/deletes from `/adminswapnil`, and protected `/notes` viewer.

### Frontend (`dev-frontend`)
- **Course Player Messenger Polling & Bubble Fix**
  - `frontend/src/components/CoursePlayer.tsx`: Polls `messagesApi.list(subject.slug)` every `8000ms` while the Messenger tab is active so Discord replies appear automatically.
  - `frontend/src/components/ui/CourseChatPanel.tsx`: Fixed sender/timestamp header wrapping (`flex-wrap`, `w-fit max-w-full`) so timestamps never overflow message bubbles.
- **2-Step 6-Box OTP Password Reset UI**
  - `frontend/src/lib/api.ts`: Added `authApi.forgotPassword`, `authApi.verifyResetOtp`, and `authApi.resetPassword`.
  - `frontend/src/components/LoginPortal.tsx` & `frontend/src/components/ui/sign-up.tsx`: Added 6-box OTP entry with auto-advance, paste support, live `15:00` countdown, automatic verification on the 6th digit, red error state (`Incorrect code, please try again`), Resend code, and **Set new password** step.

---

## 2. Database Migration (Run Before Live Traffic)

In `backend` (Drizzle prefers `DATABASE_URL_UNPOOLED`, then `DIRECT_URL`, then `DATABASE_URL` — explicitly set `DATABASE_URL_UNPOOLED` to your **production** unpooled Neon URL and verify the target host before running):
```bash
DATABASE_URL_UNPOOLED="postgresql://<prod-unpooled-url>" npx drizzle-kit push
```
This ensures all tables—including `discord_threads`, `course_messages`, `course_notes`, `password_reset_tokens`, `enrollments`, `sessions`, and `profiles`—exist in production Neon.

> **Required Before Live Traffic:** Existing WordPress / MasterStudy student enrollments do not carry over automatically. Migrate active enrollments into Neon before accepting live traffic by following the migration procedure in [frontend/guide.md](frontend/guide.md).

---

## 3. Backend Deployment (Render / Railway / Fly.io)

- **Root Directory:** `backend`
- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm start`

### Production Environment Variables
```env
NODE_ENV=production
APP_ENV=production
PORT=4000

# Must match your exact live frontend origin (apex domain, no trailing slash)
CORS_ORIGIN=https://mathswithswapnil.com
FRONTEND_URL=https://mathswithswapnil.com

# Neon Postgres
DATABASE_URL=postgresql://...

# WordPress MySQL + REST API
WP_DB_HOST=...
WP_DB_PORT=3306
WP_DB_USER=...
WP_DB_PASSWORD=...
WP_DB_NAME=...
WP_DB_PREFIX=wp_
WP_DB_SSL=true
WP_API_URL=https://cms.mathswithswapnil.com
WP_API_USER=...
WP_API_APP_PASSWORD=...

# Razorpay (Live Mode)
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...

# Google OAuth
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://api.mathswithswapnil.com/api/auth/google/callback

# Google Drive Private Notes (folder must live in a Google Shared Drive or use a delegated human identity; service accounts have no personal My Drive quota)
GOOGLE_DRIVE_NOTES_FOLDER_ID=1NeHLsHSkTGpXdT1a_a5LSYehhHaODYbl
GOOGLE_SERVICE_ACCOUNT_EMAIL=...
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Discord 2-Way Course Messenger
DISCORD_GUILD_ID=1588283946419093671
DISCORD_BOT_TOKEN=<reset-and-paste-new-token-for-prod>

# Brevo SMTP (Password Reset OTP)
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<brevo-smtp-login>
SMTP_PASS=<generate-fresh-smtp-key-for-prod>
MAIL_FROM=Maths With Swapnil <boruahswapnil30@gmail.com>
```

---

## 4. Frontend Deployment (Vercel)

- **Branch Tracking:** Connect your repository in Vercel → **Add New Project**, then go to **Settings → Environments → Production → Branch Tracking** and explicitly set the production branch to `dev-frontend` (or your intended production branch).
- **Framework Preset:** `Next.js`
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `.next` (default)
- **Domain, External DNS & `www` Redirect:**
  1. In Vercel → **Settings → Domains**, add `mathswithswapnil.com` and `www.mathswithswapnil.com`.
  2. In your external DNS provider, create the exact `A` and `CNAME` records Vercel displays in **Domains** settings for both `mathswithswapnil.com` and `www.mathswithswapnil.com`, then verify both domains resolve to Vercel.
  3. Set `www.mathswithswapnil.com` to **Redirect to `mathswithswapnil.com`** so cookies and CORS always match `CORS_ORIGIN`.

### Production Environment Variables
```env
NEXT_PUBLIC_API_URL=https://api.mathswithswapnil.com
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_live_...
```

### Can the Backend Also Run on Vercel? (Important Note)
- **Not directly as-is:** `dev-backend` (`backend/src/server.ts`) is a persistent Node.js server (`node dist/server.js`) that maintains a **live Discord.js WebSocket connection** (`startDiscordBot()`), which cannot stay connected across stateless Vercel Serverless Function invocations (the bot would disconnect after responses and miss Discord replies).
- **Recommended Production Split:**
  - **Frontend (`dev-frontend`):** Deploy on **Vercel** (`Root Directory: frontend`).
  - **Backend (`dev-backend`):** Deploy on a persistent Node host (**Render paid instance**, **Railway**, **Fly.io**, or a VPS), point `api.mathswithswapnil.com` via `CNAME` to the host's target, and complete custom-domain verification + TLS certificate issuance in the host dashboard:
    - **Render:** **Settings → Custom Domains → Add Custom Domain** (`api.mathswithswapnil.com`) → add the `CNAME` → click **Verify** and wait for Render to issue the managed TLS certificate.
    - **Railway:** **Service → Settings → Networking → Custom Domain** → add `api.mathswithswapnil.com` → add the `CNAME` shown until Railway marks the TLS certificate active.
    - **Fly.io:** Run `fly certs add api.mathswithswapnil.com` → add the `CNAME` / `AAAA` records → verify with `fly certs show api.mathswithswapnil.com` until the certificate is issued.

---

## 5. External Dashboards Checklist

1. **Google Cloud Console (OAuth)**
   - **Authorized JavaScript origins:** `https://mathswithswapnil.com`
   - **Authorized redirect URIs:** `https://api.mathswithswapnil.com/api/auth/google/callback`
2. **Razorpay Dashboard**
   - Switch to **Live Mode** and update `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.
   - Set Webhook URL to `https://api.mathswithswapnil.com/api/webhooks/razorpay` for `payment.captured` and `order.paid` and copy `RAZORPAY_WEBHOOK_SECRET`.
3. **Discord Developer Portal & Keep-Alive**
   - Reset `DISCORD_BOT_TOKEN` before production and ensure **Message Content Intent** remains ON.
   - `startDiscordBot` / `resolveStudentThread` create channels and `PublicThread`s without Discord `permissionOverwrites`, so before accepting student doubts, restrict the `Course Doubts` category in Discord Server Settings to staff roles only (deny `View Channel` for `@everyone` and allow staff + bot roles) so ordinary members cannot read or post in student threads.
   - If hosting the backend on Render's free tier, add a free **UptimeRobot** HTTP monitor pinging `https://api.mathswithswapnil.com/api/health` every **5 minutes** so the server stays awake and the Discord bot receives thread replies immediately.
4. **Brevo SMTP (Requires Unblocked Port 587)**
   - Generate a fresh SMTP key for production, and create/verify the exact sender address configured in `MAIL_FROM` under Brevo **Senders** (full domain authentication is optional once that sender address is verified; if you verify `mathswithswapnil.com`, you can use `no-reply@mathswithswapnil.com`).
   - **Important:** Render's free web services block outbound SMTP port `587` (an uptime monitor does not lift this restriction). Use a paid Render instance (or a host that allows outbound SMTP), or switch `mailer.ts` to Brevo's HTTPS API (`https://api.brevo.com/v3/smtp/email` over port `443`) before running on a free tier.
5. **Test Account Cleanup (Optional)**
   - Remove the local test user `discordtest@mathswithswapnil.com` from Neon `profiles` if using the same database in production.

---

## 6. Post-Deployment Smoke Test

1. Visit `https://mathswithswapnil.com` and verify WordPress courses & media load.
2. Test **Continue with Google** on `/login` and confirm redirect back to the Student Workspace.
3. Test **Forgot password?** with an unregistered email (expect the generic `200` confirmation message without sending an OTP) and **Login** with an unregistered email or wrong password (expect `401` `Invalid email or password.`), then test **Forgot password?** with a registered email (expect 6-digit OTP email, auto-verify on 6th digit, and password reset).
4. Test `/adminswapnil` PDF upload/delete and `/notes/[id]` watermarked viewer.
5. Test **Course Player → Messenger**: send a student doubt → verify `Course Doubts` channel + thread in Discord → reply in Discord → verify reply appears in Course Player within 8 seconds.
