import { redirect } from 'next/navigation';
import { requireMerchant } from '@/lib/auth';
import RiderView from '@/components/fulfilment/RiderView';
export const metadata={title:'My deliveries | Kanti',robots:{index:false,follow:false}};
export default async function RiderPage() {
 const {db,businessId,member}=await requireMerchant();if(member.role!=='rider')redirect('/fulfilment');
 if(member.delivery_active===false)return <main className="p-6">Your rider access is inactive. Contact your operations team.</main>;
 const [active,history]=await Promise.all([db.rpc('rider_deliveries',{bid:businessId}),db.rpc('rider_delivery_history',{bid:businessId,page_number:1})]);if(active.error||history.error)throw new Error('Could not load your assignments.');
 return <RiderView deliveries={active.data??[]} history={history.data}/>;
}
