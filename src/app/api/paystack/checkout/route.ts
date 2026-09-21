import {z} from 'zod';
import {enforcePaymentLimit,paystack,paymentAdmin,paymentMode,appOrigin,readBody,json,sameOrigin} from '@/lib/paystack/server';
import {KANTI_FEE_KOBO,validCheckoutUrl} from '@/lib/paystack/rules';
export const runtime='nodejs';
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'Invalid origin.'},403);
 try{
 const {token,email,quote}=z.object({token:z.string().uuid(),email:z.string().trim().email().max(254),quote:z.object({accepted:z.literal(true),mode:z.enum(['test','live']),fee_policy:z.enum(['merchant','shared','customer']),amount_kobo:z.number().int().positive(),customer_fee_kobo:z.number().int().nonnegative(),order_amount_kobo:z.number().int().nonnegative(),revision:z.number().int().positive()})}).parse(JSON.parse(await readBody(request)));
 const origin=appOrigin();const db=paymentAdmin();const reservation=await db.rpc('reserve_paystack_checkout',{link_token:token,payer_email:email,payment_mode:paymentMode(),accepted_quote:quote});
 if(reservation.error)return json({error:'Payment details changed or checkout is unavailable. Review the latest total before trying again.',refreshQuote:true},409);
 await enforcePaymentLimit(`checkout:${token}`,10);
 const checkout=reservation.data;
 if(validCheckoutUrl(checkout.authorization_url))return json({url:checkout.authorization_url});
 const claim=await db.from('paystack_checkouts').update({initializing_at:new Date().toISOString()}).eq('id',checkout.id).is('authorization_url',null).or(`initializing_at.is.null,initializing_at.lt.${new Date(Date.now()-60000).toISOString()}`).select('id');
 if(claim.error||!claim.data?.length)return json({error:'Checkout is being prepared. Wait a minute before retrying.'},409);
 const result=await paystack<{authorization_url:string;reference:string}>('/transaction/initialize',{email:checkout.email,amount:Number(checkout.amount_kobo),currency:'NGN',reference:checkout.reference,subaccount:checkout.subaccount_code,transaction_charge:KANTI_FEE_KOBO,bearer:'subaccount',callback_url:`${origin}/pay/return`,metadata:{order_id:checkout.order_id,business_id:checkout.business_id,kanti_fee_kobo:KANTI_FEE_KOBO}});
 if(result.reference!==checkout.reference||!validCheckoutUrl(result.authorization_url))throw new Error('Unexpected checkout response.');
 const saved=await db.from('paystack_checkouts').update({authorization_url:result.authorization_url}).eq('id',checkout.id);
 if(saved.error)throw new Error('Checkout could not be saved. Contact the merchant before retrying.');return json({url:result.authorization_url});
 }catch(error){return json({error:error instanceof z.ZodError?'Enter a valid email address and accept the displayed total.':error instanceof Error?error.message:'Unable to open checkout.'},400);}
}
