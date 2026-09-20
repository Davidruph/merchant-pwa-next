import { redirect } from 'next/navigation';
import LandingPage from '@/components/landing/LandingPage';
import { session, membership } from '@/lib/auth';
export default async function Home() {
  if (!await session()) return <LandingPage />;
  redirect(await membership() ? '/dashboard' : '/onboarding');
}
