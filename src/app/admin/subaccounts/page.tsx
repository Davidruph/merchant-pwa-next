import Link from 'next/link';
import { requirePlatformAdmin } from '@/lib/admin/auth';
import { paymentMode } from '@/lib/paystack/server';
import SubaccountVerification from '@/components/admin/SubaccountVerification';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pending verification · Kanti', robots: { index: false, follow: false } };

export default async function SubaccountsPage() {
  await requirePlatformAdmin();
  return <main className="max-w-6xl mx-auto p-4 sm:p-8 space-y-6">
    <Link href="/admin" className="text-primary underline">Back to admin dashboard</Link>
    <header className="space-y-2"><p className="text-sm text-primary">Kanti · Platform operations</p>
      <h1 className="text-3xl font-semibold">Merchants pending verification</h1>
      <p className="text-ink-secondary">Check which settlement accounts still need approval in the payment provider dashboard. Verification is completed in the payment provider dashboard.</p>
    </header>
    <SubaccountVerification mode={paymentMode()} />
  </main>;
}
