import Image from 'next/image';
import Link from 'next/link';
import { FluidType } from '@/components/ui/fluid-type';
import { navigation, site } from '@/content/site';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-watermark">
        <FluidType
          lines={['Swapnil']}
          colors={['#1e293b', '#f8fafc', '#dc1432', '#ff5c72']}
          outline="rgba(255,255,255,0.22)"
          spill={0.18}
          linger={1.1}
          swirl={1.1}
          aberration={45}
          className="footer-fluid-text"
        />
      </div>
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand-block">
            <Link className="footer-brand" href="/#top" aria-label="Maths With Swapnil, home">
              <Image src="/images/mws-logo.png" alt="Maths With Swapnil" width={140} height={56} />
            </Link>
            <p>Concept-led mathematics for ADRE, Assam government exams, aptitude and quantitative mathematics.</p>
            <div className="footer-socials">
              <a href={site.social.youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube">YouTube</a>
              <a href={site.social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">Instagram</a>
              <a href={site.social.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">Facebook</a>
            </div>
          </div>
          <div className="footer-links">
            <div>
              <h2>About</h2>
              {navigation.slice(0, 4).map(({ label, href }) => (
                <Link href={href} key={href}>{label}</Link>
              ))}
            </div>
            <div>
              <h2>Courses</h2>
              <Link href={site.catalogue}>All courses</Link>
              <Link href={site.dashboard}>Student login</Link>
              <Link href="/courses/adre">ADRE Track</Link>
              <Link href="/courses/assam-government-exams">Assam Govt Exams</Link>
            </div>
            <div>
              <h2>Contact</h2>
              <a href={site.contact}>{site.email}</a>
              <a href={site.phoneHref}>{site.phone}</a>
              <span>{site.location}</span>
              <span>{site.region}</span>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Maths With Swapnil · Photos via Unsplash</span>
          <a href="#main">Back to top</a>
        </div>
      </div>
    </footer>
  );
}
