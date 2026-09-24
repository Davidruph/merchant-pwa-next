import type { Metadata } from 'next';

export function siteOrigin(value = process.env.SITE_URL): string {
  const url = new URL(value || 'https://merchant-plum.vercel.app');
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('SITE_URL must be an HTTPS origin without a path, query or credentials.');
  }
  return url.origin;
}
export const isPreview = process.env.VERCEL_ENV === 'preview';
export const siteTitle = 'Kanti | Order Management for Nigerian Small Businesses';
export const siteDescription = 'Manage orders, customers, payments and deliveries in one place. Kanti helps Nigerian small businesses create receipts, track expenses and work with their teams.';
export function publicMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, siteOrigin()).href;
  const images = [{ url: new URL('/social-image', siteOrigin()).href, width: 1200, height: 630, alt: 'Kanti — Order management for Nigerian small businesses' }];
  return {
    title, description, alternates: { canonical: url },
    robots: { index: !isPreview, follow: true },
    openGraph: { type: 'website', locale: 'en_NG', siteName: 'Kanti', title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images: images.map(image => image.url) },
  };
}
