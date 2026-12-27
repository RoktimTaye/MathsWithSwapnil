'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, coursesApi, paymentsApi, subscriptionApi, type SubscriptionRecord } from '@/lib/api';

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
  theme?: { color?: string };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
};

const RZP_LOGO_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0a0a0c"/><rect x="12" y="12" width="18" height="18" rx="4" fill="#fff"/><rect x="16" y="19.5" width="10" height="3" rx="1.5" fill="#0a0a0c"/><rect x="12" y="34" width="18" height="18" rx="4" fill="#fff"/><path d="M16 43h10M21 38v10" stroke="#0a0a0c" stroke-width="3" stroke-linecap="round"/><rect x="34" y="12" width="18" height="40" rx="4" fill="#fff"/><path d="M38 27h10M38 33h10M38 39h10" stroke="#0a0a0c" stroke-width="2.5" stroke-linecap="round"/></svg>'
  );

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
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-sdk="true"]');
    if (existing) {
      if (existing.dataset.failed === 'true') {
        existing.remove();
      } else {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener(
          'error',
          () => {
            existing.remove();
            resolve(false);
          },
          { once: true }
        );
        return;
      }
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpaySdk = 'true';
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.dataset.failed = 'true';
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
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
  const [pendingVerification, setPendingVerification] = useState<RazorpaySuccessResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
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
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function verifyPayment(response: RazorpaySuccessResponse) {
    try {
      await paymentsApi.verify({
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature
      });
      setPendingVerification(null);
      router.push(`/learn/${slug}`);
      router.refresh();
    } catch (verifyErr) {
      setPendingVerification(response);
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

    if (pendingVerification) {
      await verifyPayment(pendingVerification);
      return;
    }

    try {
      const { course, enrolled } = await coursesApi.getBySlug(slug);
      if (enrolled && subscription?.active !== false) {
        router.push(`/learn/${slug}`);
        return;
      }

      const order = await paymentsApi.createOrder(course.id);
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
        image: RZP_LOGO_SVG,
        order_id: order.orderId,
        theme: { color: '#ff0000' },
        handler: async (response) => {
          await verifyPayment(response);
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
          Expires in {subscription.daysRemaining} {subscription.daysRemaining === 1 ? 'day' : 'days'}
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
