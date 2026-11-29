import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/daftar-sekolah'],
        disallow: ['/admin', '/school', '/login'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
