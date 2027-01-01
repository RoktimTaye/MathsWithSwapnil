"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Mail, Printer } from "lucide-react";
import { LoaderThree } from "@/components/ui/loader";
import { ReceiptPrinter } from "@/components/ui/receipt-printer";
import { subjects } from "@/content/site";
import { ApiError, authApi } from "@/lib/api";
import {
  buildReceiptMailto,
  clearLastReceipt,
  downloadReceiptHtml,
  loadLastReceipt,
  type PaymentReceiptData,
} from "@/lib/receipt";

export function ReceiptClient({ initialSlug }: { initialSlug?: string }) {
  const course = subjects.find((s) => s.slug === initialSlug) ?? subjects[0];
  const [receipt, setReceipt] = useState<PaymentReceiptData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [verifyError, setVerifyError] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [statusNote, setStatusNote] = useState("");

  useEffect(() => {
    let cancelled = false;
    const saved = loadLastReceipt();
    if (!saved || !saved.customerEmail) {
      if (saved && !saved.customerEmail) {
        clearLastReceipt();
      }
      Promise.resolve().then(() => {
        if (!cancelled) {
          setReceipt(null);
          setNeedsSignIn(false);
          setVerifyError(false);
          setLoaded(true);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    authApi
      .me()
      .then((res) => {
        if (cancelled) return;
        const currentEmail = res.user?.email?.toLowerCase();
        const receiptEmail = saved.customerEmail?.toLowerCase();
        if (!currentEmail || !receiptEmail || receiptEmail !== currentEmail) {
          clearLastReceipt();
          setReceipt(null);
        } else {
          setReceipt(saved);
        }
        setVerifyError(false);
        setNeedsSignIn(false);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setReceipt(null);
          setNeedsSignIn(true);
          setVerifyError(false);
        } else {
          setReceipt(null);
          setNeedsSignIn(false);
          setVerifyError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  function handlePrinterPrint() {
    if (!receipt) return;
    downloadReceiptHtml(receipt);
    setStatusNote(
      receipt.customerEmail
        ? `Receipt downloaded for ${receipt.orderId}. Razorpay email receipt target: ${receipt.customerEmail}.`
        : `Receipt downloaded for ${receipt.orderId}.`
    );
  }

  if (!loaded) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <LoaderThree className="h-14 w-14" />
      </div>
    );
  }

  if (needsSignIn) {
    const returnTarget = initialSlug ? `/receipt?course=${encodeURIComponent(initialSlug)}` : '/receipt';
    return (
      <div className="mx-auto max-w-lg py-16 text-center space-y-5">
        <p className="text-sm font-medium text-[var(--color-accent)]">Razorpay receipt</p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
          Sign in to view your receipt
        </h1>
        <p className="text-sm text-[var(--color-muted)]">
          Your receipt is saved, but you need to sign in to verify your account before viewing it.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href={`/login?returnTo=${encodeURIComponent(returnTarget)}`}
            className="button button-red"
          >
            Sign in
          </Link>
          <button
            type="button"
            className="button button-ghost"
            onClick={() => {
              setLoaded(false);
              setNeedsSignIn(false);
              setRetryKey((k) => k + 1);
            }}
          >
            Retry Check
          </button>
        </div>
      </div>
    );
  }

  if (verifyError) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center space-y-5">
        <p className="text-sm font-medium text-[var(--color-accent)]">Razorpay receipt</p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
          Unable to verify your session
        </h1>
        <p className="text-sm text-[var(--color-muted)]">
          Your receipt is still saved, but we could not reach the server to verify your account.
        </p>
        <div className="pt-2">
          <button
            type="button"
            className="button button-red"
            onClick={() => {
              setLoaded(false);
              setVerifyError(false);
              setRetryKey((k) => k + 1);
            }}
          >
            Retry Verification
          </button>
        </div>
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center space-y-5">
        <p className="text-sm font-medium text-[var(--color-accent)]">Razorpay receipt</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
          No recent payment receipt
        </h1>
        <p className="text-sm text-[var(--color-muted)]">
          Complete a course enrollment via Razorpay Checkout to view, print, and download your payment receipt.
        </p>
        <div className="pt-2">
          <Link href={course ? `/courses/${course.slug}` : "/courses"} className="button button-red">
            <span>Browse Courses</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-center">
      <div className="space-y-5">
        <p className="text-sm font-medium text-[var(--color-accent)]">
          Razorpay receipt
        </p>

        <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
          Payment confirmed
        </h1>

        <dl className="divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)] text-sm">
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-[var(--color-muted)]">Amount</dt>
            <dd className="font-semibold text-[var(--color-ink)] tabular-nums">
              ₹{receipt.amountInr.toLocaleString("en-IN")}
              {receipt.paymentMethod ? ` (${receipt.paymentMethod})` : ""}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-[var(--color-muted)]">Order ID</dt>
            <dd className="font-mono text-xs text-[var(--color-ink)] tabular-nums">
              {receipt.orderId}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-[var(--color-muted)]">Payment ID</dt>
            <dd className="font-mono text-xs text-[var(--color-ink)] tabular-nums">
              {receipt.paymentId}
            </dd>
          </div>
          {receipt.customerEmail ? (
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-[var(--color-muted)]">Email</dt>
              <dd className="font-medium text-[var(--color-ink)]">
                {receipt.customerEmail}
              </dd>
            </div>
          ) : null}
        </dl>

        <p className="flex items-center gap-2.5 text-sm text-[var(--color-muted)]" role="status">
          <Printer className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          <span>
            {statusNote || "Press the red PRINT button on the printer to download your receipt."}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/learn/${receipt.courseSlug}`}
            className="button button-red"
          >
            <span>Go to Course</span>
          </Link>
          <a
            href={buildReceiptMailto(receipt)}
            className="button button-outline"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>Email Copy</span>
          </a>
        </div>
      </div>

      <div className="flex flex-col items-center">
        <ReceiptPrinter
          store="Maths With Swapnil"
          address="Kharguli, Guwahati, Assam"
          items={[
            {
              name: receipt.courseName,
              qty: 1,
              price: receipt.amountInr,
            },
          ]}
          currency="₹"
          taxRate={0}
          orderId={receipt.orderId}
          paymentId={receipt.paymentId}
          paymentMethod={receipt.paymentMethod}
          customerEmail={receipt.customerEmail}
          validityDays={receipt.validityDays}
          paidAt={receipt.paidAt}
          onPrint={() => handlePrinterPrint()}
        />
      </div>
    </div>
  );
}
