'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, authApi, coursesApi, paymentsApi, subscriptionApi, type AuthUser, type SubscriptionRecord } from '@/lib/api';
import { saveLastReceipt, type PaymentReceiptData } from '@/lib/receipt';

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  image?: string;
  order_id: string;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-sdk="true"]');
    const script =
      existing && existing.dataset.failed !== 'true' ? existing : document.createElement('script');

    if (existing && existing.dataset.failed === 'true') {
      existing.remove();
    }

    const cleanup = () => {
      window.clearTimeout(timer);
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!ok) {
        script.dataset.failed = 'true';
        script.remove();
      }
      resolve(ok);
    };

    const onLoad = () => finish(Boolean(window.Razorpay));
    const onError = () => finish(false);

    timer = window.setTimeout(() => finish(false), 15000);
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    if (!script.parentNode) {
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.dataset.razorpaySdk = 'true';
      document.body.appendChild(script);
    }
  });
}

export function EnrollButton({
  slug,
  courseName,
  priceInr
}: {
  slug: string;
  courseName: string;
  priceInr: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [canRetry, setCanRetry] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [validityDays, setValidityDays] = useState<number | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [isFutureStart, setIsFutureStart] = useState(false);
  const [pendingVerification, setPendingVerification] = useState<{
    response: RazorpaySuccessResponse;
    amountInr: number;
    paidAt: string;
    validityDays?: number;
  } | null>(null);
  const [pendingReceipt, setPendingReceipt] = useState<PaymentReceiptData | null>(null);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled) setUser(res.user);
      })
      .catch(() => {
        // Visitor is not signed in
      });

    subscriptionApi
      .status()
      .then((res) => {
        if (cancelled) return;
        const match = res.subscriptions.find((s) => s.courseSlug === slug) ?? null;
        setSubscription(match);
      })
      .catch(() => {
        // Visitor is not signed in or backend is offline
      });

    coursesApi
      .getBySlug(slug)
      .then((res) => {
        if (cancelled) return;
        if (typeof res.course.validityDays === 'number' && res.course.validityDays > 0) {
          setValidityDays(res.course.validityDays);
        }
        setStartAt(res.course.startAt ?? null);
        setIsFutureStart(
          Boolean(res.course.startAt && new Date(res.course.startAt).getTime() > Date.now())
        );
      })
      .catch(() => {
        // Backend offline — hide validity label cleanly
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function verifyPayment(
    response: RazorpaySuccessResponse,
    orderAmountInr: number,
    capturedPaidAt: string,
    orderValidityDays?: number
  ) {
    try {
      const verifyRes = await paymentsApi.verify({
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature
      });
      setPendingVerification(null);

      let resolvedUser: AuthUser | null = null;
      try {
        const meRes = await authApi.me();
        resolvedUser = meRes.user;
        setUser(meRes.user);
      } catch {
        resolvedUser = null;
      }

      if (!resolvedUser?.email) {
        setPendingVerification({
          response,
          amountInr: orderAmountInr,
          paidAt: capturedPaidAt,
          validityDays: orderValidityDays
        });
        setError('Payment verified, but we could not confirm your signed-in account. Please sign in or click Retry.');
        setCanRetry(true);
        setLoading(false);
        return;
      }

      const formattedPaidAt = verifyRes.paidAt
        ? new Date(verifyRes.paidAt).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        : capturedPaidAt;

      const receiptData: PaymentReceiptData = {
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        courseSlug: slug,
        courseName,
        amountInr: orderAmountInr,
        ...(verifyRes.method ? { paymentMethod: verifyRes.method } : {}),
        ...(typeof orderValidityDays === 'number' && orderValidityDays > 0
          ? { validityDays: orderValidityDays }
          : {}),
        ...(resolvedUser?.fullName ? { customerName: resolvedUser.fullName } : {}),
        ...(resolvedUser?.email ? { customerEmail: resolvedUser.email } : {}),
        paidAt: formattedPaidAt
      };
      if (!saveLastReceipt(receiptData)) {
        setPendingReceipt(receiptData);
        setError('Payment verified, but browser storage is blocked or full. Free up space and click Retry.');
        setCanRetry(true);
        setLoading(false);
        return;
      }
      setPendingReceipt(null);
      router.push(`/receipt?course=${encodeURIComponent(slug)}`);
      router.refresh();
    } catch (verifyErr) {
      setPendingVerification({
        response,
        amountInr: orderAmountInr,
        paidAt: capturedPaidAt,
        validityDays: orderValidityDays
      });
      setError(
        verifyErr instanceof ApiError
          ? verifyErr.message
          : 'Payment verification failed. Click Retry to verify without paying again.'
      );
      setCanRetry(true);
      setLoading(false);
    }
  }

  async function handleEnroll() {
    setError('');
    setNotice('');
    setCanRetry(false);
    setLoading(true);

    if (pendingReceipt) {
      if (saveLastReceipt(pendingReceipt)) {
        setPendingReceipt(null);
        router.push(`/receipt?course=${encodeURIComponent(slug)}`);
        router.refresh();
      } else {
        setError('Payment verified, but browser storage is still blocked or full. Please allow storage and retry.');
        setCanRetry(true);
        setLoading(false);
      }
      return;
    }

    if (pendingVerification) {
      await verifyPayment(
        pendingVerification.response,
        pendingVerification.amountInr,
        pendingVerification.paidAt,
        pendingVerification.validityDays
      );
      return;
    }

    try {
      const { course, enrolled } = await coursesApi.getBySlug(slug);
      const courseValidity =
        typeof course.validityDays === 'number' && course.validityDays > 0
          ? course.validityDays
          : null;
      if (courseValidity !== null) {
        setValidityDays(courseValidity);
      }
      if (enrolled) {
        router.push(`/learn/${slug}`);
        return;
      }

      const order = await paymentsApi.createOrder(course.id);
      const orderAmountInr = Math.round(order.amount / 100);
      const orderValidity =
        typeof order.validityDays === 'number' && order.validityDays > 0
          ? order.validityDays
          : null;
      if (orderValidity !== null) {
        setValidityDays(orderValidity);
      }
      const resolvedValidityDays = orderValidity ?? courseValidity ?? validityDays ?? undefined;
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        setError('Unable to load Razorpay Checkout. Please check your connection and try again.');
        setCanRetry(true);
        setLoading(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Maths With Swapnil',
        description: courseName,
        image:
          typeof window !== 'undefined' && window.location.protocol === 'https:'
            ? `${window.location.origin}/images/mws-mark.png`
            : undefined,
        order_id: order.orderId,
        prefill: user ? { name: user.fullName, email: user.email } : undefined,
        theme: { color: '#ff0000' },
        handler: async (response) => {
          setLoading(true);
          const capturedPaidAt = new Date().toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
          await verifyPayment(response, orderAmountInr, capturedPaidAt, resolvedValidityDays);
        },
        modal: {
          ondismiss: () => {
            setNotice('Payment cancelled — you can try again anytime.');
            setLoading(false);
          }
        }
      });

      rzp.on('payment.failed', (res) => {
        setError(res.error?.description || 'Payment failed. Please try again.');
        setCanRetry(true);
        setLoading(false);
      });

      rzp.open();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push(`/login?returnTo=${encodeURIComponent(`/courses/${slug}`)}`);
        return;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to start checkout. Please ensure the backend server is running.'
      );
      setCanRetry(true);
      setLoading(false);
    }
  }

  if (subscription?.active) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <Link href={`/learn/${slug}`} className="button button-red" data-magnetic>
          <span>Go to Course</span>
        </Link>
        <span className="detail-enrolled num">
          {subscription.currentPeriodEnd
            ? `Expires ${new Date(subscription.currentPeriodEnd).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
            : `Expires in ${subscription.daysRemaining} ${subscription.daysRemaining === 1 ? 'day' : 'days'}`}
        </span>
      </div>
    );
  }

  const isRenewal = Boolean(subscription && !subscription.active);
  const idleLabel = isRenewal ? `Renew for ₹${priceInr}` : `Enroll Now — ₹${priceInr}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <button
        type="button"
        className="button button-red"
        data-magnetic
        onClick={handleEnroll}
        disabled={loading}
      >
        <span>{loading ? 'Opening checkout…' : idleLabel}</span>
      </button>
      {validityDays !== null ? (
        <span className="detail-enrolled num">
          {startAt && isFutureStart
            ? `Access runs for ${validityDays} ${validityDays === 1 ? 'day' : 'days'} starting ${new Date(startAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
            : `Access runs for ${validityDays} ${validityDays === 1 ? 'day' : 'days'} from purchase`}
        </span>
      ) : null}
      {notice ? (
        <p className="detail-enrolled" role="status" style={{ margin: 0 }}>
          {notice}
        </p>
      ) : null}
      {error ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' }}>
          <p className="portal-error" role="alert" style={{ margin: 0 }}>
            {error}
          </p>
          {canRetry ? (
            <button type="button" className="button button-outline" onClick={handleEnroll} disabled={loading}>
              Retry Payment
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
