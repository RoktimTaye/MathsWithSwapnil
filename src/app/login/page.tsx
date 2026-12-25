import type { Metadata } from 'next';
import { LoginPortal } from '@/components/LoginPortal';
import { Motion } from '@/components/Motion';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Student Login',
  description: 'Sign in to the Maths With Swapnil learning portal to access courses, recorded lectures, and practice tracks.',
  path: '/login',
  noIndex: true
});

export default function LoginPage() {
  return (
    <Motion>
      <main id="main" className="portal-page">
        <div className="container">
          <LoginPortal />
        </div>
      </main>
    </Motion>
  );
}
