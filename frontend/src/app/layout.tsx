import type { Metadata } from 'next';
import { Bricolage_Grotesque, Dancing_Script, Instrument_Serif, Manrope } from 'next/font/google';
import { SiteChrome } from '@/components/SiteChrome';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/seo';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap'
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap'
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap'
});

const dancingScript = Dancing_Script({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-script',
  display: 'swap'
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Maths With Swapnil | ADRE & Competitive Maths',
    template: `%s | ${SITE_NAME}`
  },
  description:
    'Concept-led mathematics preparation for ADRE 3.0, Assam Police SI, and competitive government exams by Swapnil Boruah in Guwahati.',
  alternates: {
    canonical: '/'
  },
  openGraph: {
    title: 'Maths With Swapnil | ADRE & Competitive Maths',
    description:
      'Master mathematics from basics to exam speed with structured ADRE live & recorded classes, PDF notes, and doubt support.',
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'Maths With Swapnil — ADRE Maths Course'
      }
    ]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Maths With Swapnil | ADRE & Competitive Maths',
    description:
      'Master mathematics for ADRE 3.0 & Assam government exams with concept-first classes by Swapnil Boruah.',
    images: [DEFAULT_OG_IMAGE]
  },
  robots: {
    index: true,
    follow: true
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${manrope.variable} ${instrumentSerif.variable} ${dancingScript.variable} dark`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='light'){document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');}}catch(e){}})();`
          }}
        />
      </head>
      <body>
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
