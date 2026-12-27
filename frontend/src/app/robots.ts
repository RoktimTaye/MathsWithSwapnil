import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/adminswapnil', '/login', '/learn/', '/api/', '/wp-admin', '/wp-login.php']
      }
    ],
    sitemap: `${SITE_URL}/sitemap.xml`
  };
}
