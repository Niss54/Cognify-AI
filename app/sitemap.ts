import type { MetadataRoute } from 'next';

function baseUrl(): string {
  const configured = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.PUBLIC_URL ||
    'https://cognifier.in'
  ).trim();
  return configured.replace(/\/+$/, '');
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = baseUrl();
  const lastModified = new Date();
  return [
    { url: `${origin}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${origin}/login`, lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${origin}/signup`, lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${origin}/privacy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${origin}/terms`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
