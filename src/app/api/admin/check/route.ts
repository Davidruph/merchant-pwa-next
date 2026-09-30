import {z} from 'zod';
import {requirePlatformAdmin} from '@/lib/admin/auth';
import {summarizeEvidence} from '@/lib/admin/evidence';
import {paymentAdmin,paymentMode,paystack,enforcePaymentLimit,json,readBody,sameOrigin} from '@/lib/paystack/server';
import {matchesPayment} from '@/lib/paystack/rules';
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'Invalid origin.'},403);
 const {db,user}=await requirePlatformAdmin();
 try{
  const {reference}=z.object({reference:z.string().regex(/^kanti-[0-9a-f-]{36}$/)}).parse(JSON.parse(await readBody(request)));
  const local=await db.rpc('platform_checkout',{tx_reference:reference});if(local.error||!local.data)return json({error:'Checkout unavailable.'},404);
  const checkout=local.data;if(checkout.mode!==paymentMode())return json({error:'This checkout belongs to a different payment environment.'},409);
  await enforcePaymentLimit(`admin-check:${user.id}`,10);
  const payment=await paystack<Record<string,unknown>>(`/transaction/verify/${encodeURIComponent(reference)}`);
  const id=String(payment.id);if(!/^[1-9][0-9]*$/.test(id)||typeof payment.status!=='string')throw new Error('Unexpected payment data.');
  const identity=payment.reference===reference&&payment.domain===checkout.mode&&payment.currency==='NGN'&&payment.amount===Number(checkout.amount_kobo);
  const matches=identity&&(payment.status!=='success'||matchesPayment(payment,{...checkout,subaccount_code:'',email:'',authorization_url:null}));
  // Provider calls are GET-only. Never call the payment completion RPC here.
  const evidence=await Promise.allSettled([paystack<unknown>(`/refund?transaction=${id}&perPage=100&page=1`),paystack<unknown>(`/dispute?transaction=${id}&perPage=100&page=1`)]);
  const refunds=identity&&evidence[0].status==='fulfilled'?summarizeEvidence(evidence[0].value,id,'refund'):null;
  const disputes=identity&&evidence[1].status==='fulfilled'?summarizeEvidence(evidence[1].value,id,'dispute'):null;
  const observation={provider_status:payment.status.slice(0,60),amount_matches:matches,refund_kobo:refunds?.amount??null,refund_count:refunds?.count??null,dispute_count:disputes?.count??null};
  // Recheck MFA/access after external requests, then save only the observation.
  const gate=await db.rpc('platform_admin_status');if(gate.error||!gate.data?.allowed||!gate.data.mfa)return json({error:'Admin access expired.'},403);
  const saved=await paymentAdmin().rpc('save_platform_payment_check',{actor:user.id,tx_reference:reference,observation});if(saved.error)throw new Error('Could not save the reconciliation observation.');
  return json({ok:true});
 }catch{return json({error:'Provider check failed. No payment status was changed. Check Payment provider directly or retry later.'},503);}
}
