import { redirect } from 'next/navigation';
import { requireMerchant } from '@/lib/auth';
import RiderView from '@/components/fulfilment/RiderView';
export const metadata={title:'My deliveries | Kanti',robots:{index:false,follow:false}};
export default async function RiderPage() {
 const {db,businessId,member}=await requireMerchant();if(member.role!=='rider')redirect('/fulfilment');
 if(member.delivery_active===false)return <main className="p-6">Your rider access is inactive. Contact your operations team.</main>;
 const {data,error}=await db.rpc('rider_deliveries',{bid:businessId});if(error)throw new Error('Could not load your assignments.');
 return <RiderView deliveries={data??[]}/>;
}
