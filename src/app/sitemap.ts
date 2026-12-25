import type { MetadataRoute } from 'next';
import { subjects } from '@/content/site';
import { SITE_URL } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/courses`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/approach`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/faq`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.6 }
  ];

  const courseRoutes: MetadataRoute.Sitemap = subjects.map((subject) => ({
    url: `${SITE_URL}/courses/${subject.slug}`,
    changeFrequency: 'weekly',
    priority: 0.9
  }));

  return [...staticRoutes, ...courseRoutes];
}
