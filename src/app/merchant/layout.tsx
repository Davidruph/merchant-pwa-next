import { requireMerchant } from '@/lib/auth';
export default async function MerchantLayout({children}: {children:React.ReactNode}) {
  await requireMerchant();
  return children;
}
