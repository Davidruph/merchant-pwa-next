import 'server-only';
import {createHash} from 'node:crypto';
import {revalidatePath} from 'next/cache';
import {createClient} from '@supabase/supabase-js';
import {supabaseConfig} from '@/lib/supabase/config';
import {matchesPayment,type Checkout} from './rules';
export function paymentMode():'test'|'live'{return process.env.PAYSTACK_MODE==='live'?'live':'test';}
export function paymentConfigured(){return Boolean(process.env.PAYSTACK_SECRET_KEY?.startsWith(`sk_${paymentMode()}_`)&&process.env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'));}
export function paystackSecret(){
 const secret=process.env.PAYSTACK_SECRET_KEY;
 if(!secret?.startsWith(`sk_${paymentMode()}_`))throw new Error('Payment configuration is not ready.');return secret;
}
export function paymentAdmin(){
 const key=process.env.SUPABASE_SECRET_KEY;if(!key?.startsWith('sb_secret_'))throw new Error('Payment configuration is not ready.');
 return createClient(supabaseConfig().url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export function appOrigin(){
 if(!process.env.APP_URL)throw new Error('Set APP_URL before enabling checkout.');
 const url=new URL(process.env.APP_URL);
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw new Error('Set a secure APP_URL.');
 if(paymentMode()==='live'&&url.protocol!=='https:')throw new Error('Live payments require HTTPS.');return url.origin;
}
export async function paystack<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch(`https://api.paystack.co${path}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${paystackSecret()}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const result=await response.json();if(!response.ok||result.status!==true)throw new Error('Paystack could not complete this request. Please retry or contact the merchant.');return result.data as T;
}
export async function verifyPayment(reference:string,limited=false){
 if(!/^kanti-[0-9a-f-]{36}$/.test(reference))throw new Error('Invalid payment reference.');
 const db=paymentAdmin();const {data:checkout,error}=await db.from('paystack_checkouts').select('*').eq('reference',reference).eq('mode',paymentMode()).maybeSingle();
 if(error||!checkout)throw new Error('Payment not found.');
 if(checkout.status==='paid')return {paid:true};
 if(limited)await enforcePaymentLimit(`verify:${reference}`,10);
 const payment=await paystack<Record<string,unknown>>(`/transaction/verify/${encodeURIComponent(reference)}`);
 if(payment.status!=='success')return {paid:false};
 if(!matchesPayment(payment,checkout as Checkout))throw new Error('Payment details need review. Contact the merchant.');
 const result=await db.rpc('complete_paystack_checkout',{tx_reference:reference,tx_id:String(payment.id),tx_amount:payment.amount,tx_currency:payment.currency,tx_mode:payment.domain,tx_fee:payment.fees});
 if(result.error)throw new Error('Payment received but confirmation needs review. Contact the merchant.');revalidatePath('/','layout');return {paid:true};
}
export async function readBody(request:Request,max=16384){
 const reader=request.body?.getReader();if(!reader)throw new Error('Missing request.');const parts:Uint8Array[]=[];let size=0;
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new Error('Request too large.');}parts.push(value);}return Buffer.concat(parts).toString('utf8');
}
export function json(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});}
export function sameOrigin(request:Request){return request.headers.get('origin')===new URL(request.url).origin;}

export async function enforcePaymentLimit(scope:string,maximum=10){
 const result=await paymentAdmin().rpc('take_payment_rate_limit',{bucket_key:createHash('sha256').update(scope).digest('hex'),maximum,window_seconds:60});
 if(result.error)throw new Error('Payment safeguards are not configured. Please contact the merchant.');
 if(result.data!==true)throw new Error('Too many requests. Wait a minute and try again.');
}
