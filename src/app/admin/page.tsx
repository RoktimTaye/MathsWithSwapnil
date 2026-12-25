import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/AdminDashboard';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Admin Dashboard',
  description: 'Internal admin dashboard for Maths With Swapnil.',
  path: '/admin',
  noIndex: true
});

export default function AdminPage() {
  return (
    <main id="main" className="adm-page">
      <div className="container">
        <AdminDashboard />
      </div>
    </main>
  );
}
