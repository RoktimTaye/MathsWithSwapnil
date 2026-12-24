import type { Metadata } from 'next';
import { LoginPortal } from '@/components/LoginPortal';
import { Motion } from '@/components/Motion';

export const metadata: Metadata = {
  title: 'Student Login | Maths With Swapnil',
  description: 'Sign in to the Maths With Swapnil learning portal to access courses, recorded lectures, and practice tracks.'
};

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
