import Link from 'next/link';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { requireMerchant } from '@/lib/auth';
import Operations from '@/components/fulfilment/Operations';
import type { Batch,ImportRow,Rider,DispatchOrder,Summary,Collection,Remittance } from '@/lib/fulfilment/types';
export const metadata={title:'Fulfilment | Kanti',robots:{index:false,follow:false}};
export default async function Fulfilment({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
 const {db,businessId,member}=await requireMerchant();if(member.role==='rider')redirect('/rider');if(!['owner','admin'].includes(member.role))redirect('/dashboard');
 const params=await searchParams;const pageNumber=(v:string|undefined)=>Math.max(1,Math.min(10000,Math.floor(Number(v)||1)));const page=pageNumber(params.page);const batchPage=pageNumber(params.batchPage),collectionPage=pageNumber(params.collectionPage),remittancePage=pageNumber(params.remittancePage);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 let from=z.string().date().safeParse(params.from).success?params.from!:today;let to=z.string().date().safeParse(params.to).success?params.to!:today;
 if(to<from||Date.parse(to)-Date.parse(from)>366*86400000){from=today;to=today;}
 const filters={...params,date:z.string().date().safeParse(params.date).success?params.date:''};
 const [batches,riders,orders,summary,attempts,remittances,period]=await Promise.all([
  db.from('order_import_batches').select('*',{count:'exact'}).eq('business_id',businessId).order('created_at',{ascending:false}).range((batchPage-1)*20,batchPage*20-1),
  db.from('business_members').select('user_id,name,delivery_phone,delivery_states,delivery_active').eq('business_id',businessId).eq('role','rider'),
  db.rpc('fulfilment_orders',{bid:businessId,filters,page_number:Math.floor(page)}), db.rpc('fulfilment_summary',{bid:businessId}),
  db.rpc('pending_collections',{bid:businessId,page_number:collectionPage}),
  db.from('rider_remittances').select('*',{count:'exact'}).eq('business_id',businessId).order('recorded_at',{ascending:false}).range((remittancePage-1)*50,remittancePage*50-1),
  db.rpc('fulfilment_period',{bid:businessId,from_day:from,to_day:to}),
 ]);
 for(const result of [batches,riders,orders,summary,attempts,remittances,period])if(result.error)throw new Error('Unable to load fulfilment. Check migrations and access.');
 let rows:ImportRow[]=[];let rowCount=0;
 const rowPage=pageNumber(params.rowPage);
 if(params.review&&batches.data?.some(b=>b.id===params.review)) {
  const result=await db.from('order_import_rows').select('*',{count:'exact'}).eq('business_id',businessId).eq('batch_id',params.review).order('row_number').range((rowPage-1)*50,rowPage*50-1);if(result.error)throw new Error('Unable to load import rows.');rows=result.data;rowCount=result.count??0;
 }

 return <main className="min-h-screen bg-canvas p-4 sm:p-8"><div className="mx-auto max-w-6xl"><Link href="/dashboard" className="text-primary">← Kanti workspace</Link><h1 className="mt-5 text-3xl font-bold">Fulfilment</h1><p className="mt-2 mb-6 text-ink-secondary">Review imports, dispatch riders and reconcile collections.</p><Operations batches={batches.data as Batch[]} riders={riders.data as Rider[]} orders={orders.data.rows as DispatchOrder[]} summary={summary.data as Summary} collections={attempts.data.rows as Collection[]} remittances={remittances.data as Remittance[]} rows={rows} rowCount={rowCount} rowPage={rowPage} orderCount={orders.data.count??0} page={page} period={period.data} from={from} to={to} batchPage={batchPage} batchCount={batches.count??0} collectionPage={collectionPage} collectionCount={attempts.data.count} remittancePage={remittancePage} remittanceCount={remittances.count??0} review={params.review??''}/></div></main>;
}
