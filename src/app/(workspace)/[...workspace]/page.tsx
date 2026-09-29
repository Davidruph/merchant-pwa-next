import { notFound } from 'next/navigation';
import MerchantApp from '@/components/MerchantApp';
import { loadMerchant } from '@/lib/data';
import { workspaceRoute } from '@/lib/navigation';
export const metadata={robots:{index:false,follow:false}};
export default async function Workspace({params,searchParams}:{params:Promise<{workspace:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const route = workspaceRoute((await params).workspace);
 if (!route) notFound();
 return <MerchantApp data={await loadMerchant({...await searchParams,...route})}/>;
}
