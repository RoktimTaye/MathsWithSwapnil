import { createHmac, timingSafeEqual } from 'node:crypto';
import type { RazorpayConfig } from '../env.js';

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

export interface RazorpayPaymentEntity {
  id: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status: string;
  method?: string | null;
  created_at?: number;
}

function safeEqualHex(expectedHex: string, providedHex: string): boolean {
  if (!providedHex || expectedHex.length !== providedHex.length) return false;
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(providedHex, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  const expected = createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqualHex(expected, signature.trim().toLowerCase());
}

export function verifyWebhookSignature(
  rawBody: Buffer,
  signature: string,
  webhookSecret: string
): boolean {
  const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature.trim().toLowerCase());
}

export async function createRazorpayOrder(
  config: RazorpayConfig,
  params: {
    amountPaise: number;
    currency: 'INR';
    receipt: string;
    notes?: Record<string, string>;
  }
): Promise<RazorpayOrderResponse> {
  const auth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: params.currency,
      receipt: params.receipt,
      notes: params.notes,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Razorpay order creation failed with status ${res.status}`);
  }

  const data = (await res.json()) as Partial<RazorpayOrderResponse>;
  if (!data.id || typeof data.amount !== 'number' || !data.currency) {
    throw new Error('Invalid response from Razorpay order API');
  }

  return {
    id: data.id,
    amount: data.amount,
    currency: data.currency,
    status: data.status ?? 'created',
  };
}

export async function fetchRazorpayPayment(
  config: RazorpayConfig,
  paymentId: string
): Promise<RazorpayPaymentEntity> {
  const auth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64');
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Razorpay payment lookup failed with status ${res.status}`);
  }
  const data = (await res.json()) as Partial<RazorpayPaymentEntity>;
  if (!data.id || !data.status) {
    throw new Error('Invalid response from Razorpay payment lookup');
  }
  return {
    id: data.id,
    order_id: data.order_id,
    amount: data.amount,
    currency: data.currency,
    status: data.status,
    method: data.method ?? null,
    created_at: data.created_at,
  };
}

export async function captureRazorpayPayment(
  config: RazorpayConfig,
  paymentId: string,
  amountPaise: number,
  currency: string
): Promise<RazorpayPaymentEntity> {
  const auth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64');
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountPaise, currency }),
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Razorpay payment capture failed with status ${res.status}`);
  }
  const data = (await res.json()) as Partial<RazorpayPaymentEntity>;
  if (!data.id || !data.status) {
    throw new Error('Invalid response from Razorpay capture API');
  }
  return {
    id: data.id,
    order_id: data.order_id,
    amount: data.amount,
    currency: data.currency,
    status: data.status,
    method: data.method ?? null,
    created_at: data.created_at,
  };
}
