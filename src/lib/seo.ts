import type { Metadata } from 'next';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mathswithswapnil.com').replace(/\/$/, '');
export const SITE_NAME = 'Maths With Swapnil';
export const DEFAULT_OG_IMAGE = '/images/course-adre-real.jpg';

type PageSeoOptions = {
  title: string;
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
};

/** Builds consistent Next.js Metadata with self-referencing canonical, Open Graph, Twitter cards, and robots rules. */
export function buildPageMetadata({
  title,
  description,
  path,
  image = DEFAULT_OG_IMAGE,
  noIndex = false
}: PageSeoOptions): Metadata {
  const canonical = path.startsWith('/') ? path : `/${path}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical,
      siteName: SITE_NAME,
      locale: 'en_IN',
      type: 'website',
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: `${title} — ${SITE_NAME}`
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [image]
    },
    robots: noIndex
      ? { index: false, follow: false, nocache: true }
      : { index: true, follow: true }
  };
}
