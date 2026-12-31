export type PaymentReceiptData = {
  orderId: string;
  paymentId: string;
  courseSlug: string;
  courseName: string;
  amountInr: number;
  validityDays?: number;
  paymentMethod?: string;
  paymentDetail?: string;
  customerName?: string;
  customerEmail?: string;
  paidAt: string;
  isTest?: boolean;
};

const RECEIPT_STORAGE_KEY = "mws_last_receipt";

export function saveLastReceipt(receipt: PaymentReceiptData): boolean {
  if (typeof window === "undefined") return false;
  try {
    sessionStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
    return true;
  } catch {
    return false;
  }
}

export function loadLastReceipt(): PaymentReceiptData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PaymentReceiptData;
  } catch {
    return null;
  }
}

export function clearLastReceipt(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(RECEIPT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function downloadReceiptHtml(receipt: PaymentReceiptData): void {
  if (typeof window === "undefined") return;
  const studentRow = receipt.customerName
    ? `<div class="row"><span>Student</span><span>${escapeHtml(receipt.customerName)}</span></div>`
    : "";
  const emailRow = receipt.customerEmail
    ? `<div class="row"><span>Email</span><span>${escapeHtml(receipt.customerEmail)}</span></div>`
    : "";
  const methodText = receipt.paymentMethod
    ? `${escapeHtml(receipt.paymentMethod)}${receipt.paymentDetail ? ` (${escapeHtml(receipt.paymentDetail)})` : ""}`
    : "";
  const methodRow = methodText
    ? `<div class="row"><span>Method</span><span>${methodText}</span></div>`
    : "";
  const validityRow =
    typeof receipt.validityDays === "number" && receipt.validityDays > 0
      ? `<div class="row"><span>Access Validity</span><span>${receipt.validityDays} days</span></div>`
      : "";
  const emailFooter = receipt.customerEmail
    ? `<br/>Official Razorpay email receipt sent to ${escapeHtml(receipt.customerEmail)}`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(receipt.orderId)} — Maths With Swapnil</title>
  <style>
    body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #f4f2ec; color: #1f1f1c; padding: 32px; }
    .ticket { max-width: 380px; margin: 0 auto; background: #fdfdfa; padding: 28px 24px; border: 1px dashed #c8c4b8; }
    h1 { font-size: 18px; letter-spacing: 0.08em; text-transform: uppercase; text-align: center; margin: 0 0 4px; }
    .sub { font-size: 12px; text-align: center; color: #555; margin: 0 0 14px; }
    hr { border: 0; border-top: 1px dashed #999; margin: 12px 0; }
    .row { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; line-height: 1.6; }
    .total { font-size: 15px; font-weight: 700; }
    .foot { text-align: center; font-size: 11px; color: #666; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="ticket">
    <h1>Maths With Swapnil</h1>
    <p class="sub">Kharguli, Guwahati, Assam · Razorpay Payment Receipt</p>
    <hr />
    <div class="row"><span>Order ID</span><span>${escapeHtml(receipt.orderId)}</span></div>
    <div class="row"><span>Payment ID</span><span>${escapeHtml(receipt.paymentId)}</span></div>
    <div class="row"><span>Date</span><span>${escapeHtml(receipt.paidAt)}</span></div>
    ${studentRow}
    ${emailRow}
    ${methodRow}
    <hr />
    <div class="row"><span>1 x ${escapeHtml(receipt.courseName)}</span><span>₹${receipt.amountInr.toLocaleString("en-IN")}</span></div>
    ${validityRow}
    <hr />
    <div class="row total"><span>Total Paid</span><span>₹${receipt.amountInr.toLocaleString("en-IN")}</span></div>
    <hr />
    <p class="foot">Status: PAID${receipt.isTest ? " (TEST MODE)" : ""}${emailFooter}</p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `MathsWithSwapnil-Receipt-${receipt.orderId.replace(/[^a-zA-Z0-9_-]/g, "")}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildReceiptMailto(receipt: PaymentReceiptData): string {
  const subject = `Maths With Swapnil — Payment Receipt (${receipt.orderId})`;
  const greeting = receipt.customerName ? `Hello ${receipt.customerName},` : "Hello,";
  const lines = [
    greeting,
    "",
    "Here is your Razorpay payment receipt for Maths With Swapnil:",
    `Course: ${receipt.courseName}`,
    `Amount Paid: ₹${receipt.amountInr.toLocaleString("en-IN")}`,
  ];
  if (typeof receipt.validityDays === "number" && receipt.validityDays > 0) {
    lines.push(`Validity: ${receipt.validityDays} days`);
  }
  if (receipt.paymentMethod) {
    lines.push(
      `Payment Method: ${receipt.paymentMethod}${receipt.paymentDetail ? ` (${receipt.paymentDetail})` : ""}`
    );
  }
  lines.push(
    `Order ID: ${receipt.orderId}`,
    `Payment ID: ${receipt.paymentId}`,
    `Date: ${receipt.paidAt}`,
    "",
    "Thank you for learning with Maths With Swapnil!"
  );

  const recipient = receipt.customerEmail ? encodeURIComponent(receipt.customerEmail) : "";
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
