import { redirect } from 'next/navigation';
import { session, membership } from '@/lib/auth';
export default async function Home() {
  if (!await session()) redirect('/login');
  redirect(await membership() ? '/merchant' : '/onboarding');
}
