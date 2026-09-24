import type { MetadataRoute } from 'next';
import { isPreview, siteOrigin } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  if (isPreview) return [];
  return ['/', '/terms', '/privacy'].map(path => ({ url: new URL(path, siteOrigin()).href }));
}
