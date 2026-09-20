import { redirect } from 'next/navigation';
import { requireUser, membership } from '@/lib/auth';
import OnboardingForm from '@/components/auth/OnboardingForm';
export default async function Onboarding() {
  const { db, user } = await requireUser();
  if (await membership()) redirect('/dashboard');
  const [profile, invitations] = await Promise.all([
    db.from('profiles').select('onboarding_draft').eq('id', user.id).maybeSingle(), db.rpc('my_invitations'),
  ]);
  if (profile.error || invitations.error) throw new Error('Unable to load onboarding.');
  return <OnboardingForm draft={profile.data?.onboarding_draft ?? {}} invitations={invitations.data ?? []}/>;
}
