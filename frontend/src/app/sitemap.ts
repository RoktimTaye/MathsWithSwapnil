import type { MetadataRoute } from 'next';
import { fetchCoursesFromBackend } from '@/lib/courses';
import { SITE_URL } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/courses`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/approach`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/faq`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.6 }
  ];

  const courses = await fetchCoursesFromBackend();
  const courseRoutes: MetadataRoute.Sitemap = courses.map((subject) => ({
    url: `${SITE_URL}/courses/${subject.slug}`,
    changeFrequency: 'weekly',
    priority: 0.9
  }));

  return [...staticRoutes, ...courseRoutes];
}
