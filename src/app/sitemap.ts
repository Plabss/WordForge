import type { MetadataRoute } from 'next';
import { BARRONS_333_WORDS } from '@/data';

const BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || 'https://wordforge.plabonchowdhury.tech'
).replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${BASE_URL}/vocabulary`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/learn`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/review`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/practice`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
  ];

  const wordRoutes: MetadataRoute.Sitemap = BARRONS_333_WORDS.map((word) => ({
    url: `${BASE_URL}/vocabulary/${word.slug}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  return [...staticRoutes, ...wordRoutes];
}
