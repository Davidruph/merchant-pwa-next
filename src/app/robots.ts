import type { MetadataRoute } from 'next';
import { isPreview, siteOrigin } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  if (isPreview) return { rules: { userAgent: '*', disallow: '/' } };
  // Page-level noindex and authentication protect private routes. Allow crawlers
  // to read those directives; robots.txt is not an access-control mechanism.
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
