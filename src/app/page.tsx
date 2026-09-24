import { publicMetadata, siteTitle, siteDescription, siteOrigin } from '@/lib/seo';
import { redirect } from 'next/navigation';
import LandingPage from '@/components/landing/LandingPage';
import { session, membership } from '@/lib/auth';
export const metadata = publicMetadata('/', siteTitle, siteDescription);
export default async function Home() {
  if (!await session()) return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
      '@context': 'https://schema.org', '@type': 'WebSite', name: 'Kanti',
      url: siteOrigin(), description: siteDescription,
    }).replace(/</g, '\\u003c') }} />
    <LandingPage />
  </>;
  redirect(await membership() ? '/dashboard' : '/onboarding');
}
