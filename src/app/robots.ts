import type { MetadataRoute } from 'next';

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/vocabulary', '/vocabulary/', '/learn', '/review', '/practice'],
        disallow: ['/api/', '/account', '/settings', '/login', '/signup', '/reset-password', '/verify-email'],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
