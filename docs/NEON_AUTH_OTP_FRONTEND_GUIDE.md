# Frontend Implementation Guide: Neon Auth Email & Password + OTP Password Reset

This guide covers the frontend changes needed to enable **Email & Password sign-up/sign-in** and **Email OTP password reset** using **Neon Auth (Managed Better Auth)** alongside Google OAuth.

> **Backend / Neon Console status:** Sign-up with Email, Sign-in with Email, Google OAuth (shared dev keys), and Shared SMTP (`auth@mail.myneon.app`) are already enabled in the Neon Console (`Settings → Better Auth`).  
> **Before production:** Turn ON **Revoke sessions on password reset**, add your production/preview domains under **Trusted Domains**, replace Google shared keys with your own OAuth credentials, and connect a **custom SMTP provider** under **Email provider**.

---

## 1. Install & Configure

Install the Neon Auth client package (do **not** install bare `better-auth/client` or pass a `plugins` option):

```bash
npm install @neon/auth
```

Add the Auth URL from **Neon Console → Settings → Better Auth → Auth URL** to `.env.local`:

```env
NEXT_PUBLIC_NEON_AUTH_URL=https://<your-branch-host>/neondb/auth
```

*(Only expose `NEXT_PUBLIC_NEON_AUTH_URL` to the client. Never expose secrets.)*

---

## 2. Create the Auth Client

**File:** `src/lib/auth-client.ts`

```ts
import { createAuthClient } from "@neon/auth";

export const authClient = createAuthClient(
  process.env.NEXT_PUBLIC_NEON_AUTH_URL!
);
```

---

## 3. Shared Validation Helpers

**File:** `src/lib/auth-validation.ts`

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

---

## 4. Sign-Up & Sign-In UI (alongside Google button)

Add Email + Password inputs alongside the existing Google sign-in button in your login/signup component (e.g., `src/components/LoginPortal.tsx`).

```ts
import { authClient } from "@/lib/auth-client";
import { normalizeEmail, validateEmail, validatePassword } from "@/lib/auth-validation";

// Sign Up
export async function handleSignUp(email: string, password: string, name: string) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = name.trim();

  const err =
    (cleanName.length < 2 ? "Enter your full name." : null) ||
    validateEmail(cleanEmail) ||
    validatePassword(password);
  if (err) return { error: err };

  const { error } = await authClient.signUp.email({
    email: cleanEmail,
    password,
    name: cleanName,
  });

  if (error) return { error: error.message || "Could not create account." };
  return { error: null };
}

// Sign In
export async function handleSignIn(email: string, password: string) {
  const cleanEmail = normalizeEmail(email);
  const err = validateEmail(cleanEmail) || (!password ? "Enter your password." : null);
  if (err) return { error: err };

  const { error } = await authClient.signIn.email({
    email: cleanEmail,
    password,
  });

  // Generic error prevents email enumeration
  if (error) return { error: "Invalid email or password." };
  return { error: null };
}
```

---

## 5. Forgot Password UI (Send OTP)

1. Add a **"Forgot password?"** link on the Sign-In form.
2. Render an email form that calls `authClient.emailOtp.sendVerificationOtp`.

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

  // Always return a generic success state so attackers cannot probe registered emails
  return { error: null, sent: true, email: cleanEmail };
}
```

After `sent: true`, transition to the Reset Password step (or route to `/reset-password?email=<encoded>`).

---

## 6. Reset Password UI (Verify OTP + New Password)

Render a form with **Email** (pre-filled), **OTP code**, and **New Password**:

```ts
export async function handleResetPassword(
  email: string,
  otp: string,
  newPassword: string
) {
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

On success, redirect the user back to Sign In (e.g., `/login?reset=success`) and show a confirmation banner. Add a **Resend code** button that reuses `handleSendOtp` with the 60-second cooldown.

---

## 7. Security Requirements

- **Prevent email enumeration:** Sign-in and Forgot Password must return generic messages regardless of whether an email exists.
- **Input hygiene:** Always normalize email (`trim().toLowerCase()`), bound password length (`8–128`), and enforce numeric-only OTP input.
- **Abuse dampening:** Disable submit buttons while loading and enforce a **60s resend cooldown** on OTP requests.
- **No direct password-change for Google-only users:** Note that users who signed up with Google OAuth do not have a password unless they set/reset one via email.
- **Environment safety:** Only `NEXT_PUBLIC_NEON_AUTH_URL` is exposed to the browser.

---

## 8. QA Verification Checklist

- [ ] Sign up with a new email + password, sign out, and sign back in.
- [ ] Refresh the page and confirm the session persists.
- [ ] Click **Forgot password?**, submit that email, and verify the OTP arrives from `auth@mail.myneon.app`.
- [ ] Submit an invalid OTP and confirm a generic error is shown.
- [ ] Submit the valid OTP + new password and confirm reset succeeds.
- [ ] Sign in with the **new** password and confirm the **old** password is rejected.
- [ ] Confirm the **Resend code** button respects the 60s cooldown.
