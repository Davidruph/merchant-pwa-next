import {notFound} from 'next/navigation';
import {z} from 'zod';
import {requireMerchant} from '@/lib/auth';
import {requirePlatformAdmin} from '@/lib/admin/auth';
import SupportView,{type Inbox,type Thread} from '@/components/support/SupportView';
export type SupportParams=Promise<Record<string,string|string[]|undefined>>;
export async function supportPage(searchParams:SupportParams,admin=false){
 const auth=admin?await requirePlatformAdmin():await requireMerchant();
 const bid='businessId' in auth?auth.businessId:null;
 const params=await searchParams;
 const page=typeof params.page==='string'&&/^\d{1,5}$/.test(params.page)?Math.max(1,Math.min(10000,Number(params.page))):1;
 const status=typeof params.status==='string'&&['open','in_progress','resolved'].includes(params.status)?params.status:'';
 if(params.ticket!==undefined){
  if(!z.string().uuid().safeParse(params.ticket).success)notFound();
  const {data,error}=await auth.db.rpc('support_thread',{tid:params.ticket,bid,page_number:page});
  if(error||!data)notFound();
  return <SupportView admin={admin} thread={data as Thread} page={page} status={status}/>;
 }
 const {data,error}=await auth.db.rpc('support_inbox',{bid,page_number:page,status_filter:status});
 if(error)throw new Error('Unable to load support. Please try again.');
 let orders:{id:string;number:number}[]=[];
 if(bid){const result=await auth.db.from('orders').select('id,number').eq('business_id',bid).order('created_at',{ascending:false}).limit(100);if(result.error)throw new Error('Unable to load orders. Please try again.');orders=result.data;}
 return <SupportView admin={admin} inbox={data as Inbox} page={page} status={status} orders={orders}/>;
}
