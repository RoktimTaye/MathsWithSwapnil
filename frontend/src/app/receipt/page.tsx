import type { Metadata } from "next";
import { ReceiptClient } from "@/components/ReceiptClient";

export const metadata: Metadata = {
  title: "Payment Receipt",
  description: "Print, download, and email your Maths With Swapnil Razorpay payment receipt.",
};

export default async function ReceiptPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string }>;
}) {
  const { course } = await searchParams;

  return (
    <main id="main-content" className="shery-section shery-section-paper">
      <div className="container">
        <ReceiptClient initialSlug={course} />
      </div>
    </main>
  );
}
