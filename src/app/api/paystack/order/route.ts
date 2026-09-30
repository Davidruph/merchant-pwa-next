import {z} from 'zod';
import {requireMerchant} from '@/lib/auth';
import {paymentAdmin,paymentMode,paymentConfigured,json} from '@/lib/paystack/server';
export async function GET(request:Request){
 const {db,businessId}=await requireMerchant();const id=new URL(request.url).searchParams.get('id');if(!z.string().uuid().safeParse(id).success)return json({error:'Invalid order.'},400);
 const order=await db.from('orders').select('id').eq('business_id',businessId).eq('id',id!).maybeSingle();if(order.error||!order.data)return json({error:'Order not found.'},404);
 try{
 const requestRow=await db.from('payment_requests').select('provider,status').eq('business_id',businessId).eq('order_id',id!).not('provider','in','(cash,bank_transfer)').maybeSingle();
 if(requestRow.error)throw new Error('Unable to load payment details.');
 const settings=await db.from('businesses').select('fee_policy').eq('id',businessId).single();
 if(settings.error)throw new Error('Unable to load fee policy.');
 const common={feePolicy:settings.data.fee_policy,manualAvailable:!requestRow.data,provider:requestRow.data?.provider,legacy:requestRow.data?.provider==='simulation'};
 if(!paymentConfigured())return json({...common,ready:false,unavailableReason:'server_setup',checkout:null});
 const admin=paymentAdmin();const [account,checkout]=await Promise.all([
 admin.from('paystack_accounts').select('business_id').eq('business_id',businessId).eq('mode',paymentMode()).maybeSingle(),
 admin.from('paystack_checkouts').select('reference,status,mode,amount_kobo,kanti_fee_kobo,provider_fee_kobo,fee_policy,customer_fee_kobo').eq('business_id',businessId).eq('order_id',id!).maybeSingle()]);
 if(account.error||checkout.error)throw new Error('Online payments are temporarily unavailable. Please contact support.');
 return json({...common,ready:!!account.data,unavailableReason:account.data?null:'settlement_account',mode:paymentMode(),checkout:checkout.data});
 }catch(error){return json({error:error instanceof Error?error.message:'Payment details unavailable.'},503);}
}
