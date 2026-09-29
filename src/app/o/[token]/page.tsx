import DirectPaymentInstructions,{type PublicPaymentOptions} from '@/components/payments/DirectPaymentInstructions';
import Checkout from '@/components/payments/Checkout';
import {paymentConfigured,paymentMode} from '@/lib/paystack/server';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { configured } from '@/lib/supabase/config';
export const dynamic='force-dynamic';
export const metadata={title:'Order status · Kanti',robots:{index:false,follow:false}};
export default async function PublicOrder({params}: {params:Promise<{token:string}>}) {
  const {token}=await params;
  if(!configured()||!z.string().uuid().safeParse(token).success)notFound();
  const db=await createClient();const {data,error}=await db.rpc('public_order',{link_token:token});
  if(error)throw new Error('Unable to load order.');if(!data)notFound();
  const optionsResult=await db.rpc('public_payment_options',{link_token:token});
  if(optionsResult.error)throw new Error('Unable to load payment options.');
  const options=optionsResult.data as PublicPaymentOptions|null;
  const money=(v:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(v/100);
  return <main className="max-w-2xl mx-auto p-4 pt-12 space-y-5"><header className="text-center"><p className="text-sm text-primary">{data.business_name}</p><h1 className="font-bold text-2xl mt-2">Order ORD-{String(data.number).padStart(4,'0')}</h1></header><div className="p-4 bg-surface rounded-2xl border border-border">{data.opening_debt&&<p className="text-sm mb-2">Existing debt — the unpaid balance brought into Kanti. Earlier payments are not included.</p>}<p className="text-xs text-ink-secondary uppercase">Status</p><p className="font-semibold capitalize mt-2">{data.opening_debt?'Existing debt':String(data.status).replaceAll('_',' ')}</p><p className="text-sm mt-2">{data.simulated?'Test payment — no money collected.':`Payment: ${String(data.payment_status).replace('partial','partially paid')}`}</p></div><div className="p-4 bg-surface rounded-2xl border border-border space-y-3">{(data.items as {description:string;quantity:number;unit_price_kobo:number}[]).map((i,n)=><div key={n} className="flex justify-between text-sm gap-3"><span>{i.description || "Photo item"} × {i.quantity}</span><span className="tabular">{money(i.quantity*i.unit_price_kobo)}</span></div>)}{data.delivery_fee_kobo>0&&<p className="text-sm text-ink-secondary">Delivery: {money(data.delivery_fee_kobo)}</p>}<div className="flex justify-between font-bold border-t border-border pt-3"><span>Total</span><span className="tabular">{money(data.total_kobo)}</span></div></div><div className="p-4 bg-surface rounded-2xl border border-border space-y-2"><p>Received: {money(data.received_kobo)}</p><p className="font-semibold">Outstanding: {money(data.balance_kobo)}</p>{data.due_on&&<p>Payment due: {data.due_on}</p>}</div>{options&&<DirectPaymentInstructions options={options} reference={`ORD-${String(data.number).padStart(4,'0')}`} amount={money(data.balance_kobo)}/>} {data.status!=='cancelled'&&data.payment_status!=='paid'&&paymentConfigured()&&options?.[paymentMode()==='live'?'paystack_live':'paystack_test']?<Checkout key={token} token={token} mode={paymentMode()}/>:data.payment_status==='paid'?<p className="text-sm text-center">{data.simulated?'Test payment — not proof of payment.':'Payment confirmed.'}</p>:<p className="text-sm text-ink-secondary text-center">Contact the merchant for payment assistance.</p>}<p className="text-xs text-center text-ink-secondary">Powered by Kanti</p></main>;
}
