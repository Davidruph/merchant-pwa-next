import {z} from 'zod';
import {requireMerchant} from '@/lib/auth';
import {paymentAdmin,paymentMode,json} from '@/lib/paystack/server';
export async function GET(request:Request){
 const {db,businessId}=await requireMerchant();const id=new URL(request.url).searchParams.get('id');if(!z.string().uuid().safeParse(id).success)return json({error:'Invalid order.'},400);
 const order=await db.from('orders').select('id').eq('business_id',businessId).eq('id',id!).maybeSingle();if(order.error||!order.data)return json({error:'Order not found.'},404);
 try{const admin=paymentAdmin();const [account,checkout,requestRow]=await Promise.all([
 admin.from('paystack_accounts').select('business_id').eq('business_id',businessId).eq('mode',paymentMode()).maybeSingle(),
 admin.from('paystack_checkouts').select('reference,status,mode,amount_kobo,kanti_fee_kobo,provider_fee_kobo').eq('business_id',businessId).eq('order_id',id!).maybeSingle(),
 db.from('payment_requests').select('provider').eq('business_id',businessId).eq('order_id',id!).maybeSingle()]);
 if(account.error||checkout.error||requestRow.error)throw new Error('Apply the Paystack migration before using payments.');
 return json({ready:!!account.data,checkout:checkout.data,legacy:requestRow.data?.provider==='simulation'});
 }catch(error){return json({error:error instanceof Error?error.message:'Payment details unavailable.'},503);}
}
