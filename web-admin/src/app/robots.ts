import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://eduforgeai.web.id';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/daftar-sekolah', '/privasi', '/ketentuan'],
        disallow: ['/admin', '/admin/*', '/school', '/school/*', '/login', '/reset-password'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
