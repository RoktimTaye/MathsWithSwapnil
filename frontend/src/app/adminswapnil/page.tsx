import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/AdminDashboard';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Admin Portal',
  description: 'Internal admin portal for Maths With Swapnil.',
  path: '/adminswapnil',
  noIndex: true
});

export default function AdminSwapnilPage() {
  return (
    <main id="main" className="adm-page">
      <div className="container">
        <AdminDashboard />
      </div>
    </main>
  );
}
