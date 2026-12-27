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

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const rawReturnTo = resolved.returnTo;
  const returnTo = Array.isArray(rawReturnTo) ? rawReturnTo[0] : rawReturnTo;

  return (
    <Motion>
      <main id="main" className="portal-page">
        <div className="container">
          <LoginPortal returnTo={returnTo} />
        </div>
      </main>
    </Motion>
  );
}
