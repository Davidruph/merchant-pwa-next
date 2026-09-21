import {paystackSecret,readBody,json,verifyPayment} from '@/lib/paystack/server';
import {validSignature} from '@/lib/paystack/rules';
export const runtime='nodejs';
export async function POST(request:Request){
 try{
 const raw=await readBody(request,262144);
 if(!validSignature(raw,request.headers.get('x-paystack-signature'),paystackSecret()))return json({error:'Invalid signature.'},401);
 const event=JSON.parse(raw);
 if(event.event==='charge.success'&&typeof event.data?.reference==='string'&&event.data.reference.startsWith('kanti-'))await verifyPayment(event.data.reference);
 return json({received:true});
 }catch{return json({error:'Could not confirm event. Retry required.'},503);}
}
