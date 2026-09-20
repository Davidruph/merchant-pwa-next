import { redirect } from 'next/navigation';
import { requireMerchant } from '@/lib/auth';
import { merchantUrl } from '@/lib/navigation';
export default async function LegacyMerchant({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 await requireMerchant();
 const params = await searchParams;
 redirect(merchantUrl(typeof params.view === 'string' ? params.view : 'home',Object.fromEntries(Object.entries(params).filter((entry):entry is [string,string]=>typeof entry[1] === 'string'))));
}
