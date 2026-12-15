import type { MetadataRoute } from 'next';

function baseUrl(): string {
  const configured = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.PUBLIC_URL ||
    'https://cognifier.in'
  ).trim();
  return configured.replace(/\/+$/, '');
}

export default function robots(): MetadataRoute.Robots {
  const origin = baseUrl();
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/login', '/signup', '/privacy', '/terms', '/launch/'],
      disallow: [
        '/api/',
        '/workspace',
        '/classroom/',
        '/project-workspace/',
        '/reset-password',
        '/unsubscribe',
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
