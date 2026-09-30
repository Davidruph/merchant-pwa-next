'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {merchantUrl} from '@/lib/navigation';
import {mutate} from '@/lib/actions';
import {balanceDue} from '@/lib/domain/balances';
import type {Order} from '@/lib/domain/types';
import {estimateSharedFees,type FeePolicy} from '@/lib/paystack/fees';
import {Message,buttonClass} from '@/components/ui/feedback';
import {fmt} from '@/components/merchant/ui';
import ManualPayment from './ManualPayment';

type Details={feePolicy:FeePolicy;unavailableReason?:'server_setup'|'settlement_account'|null;mode?:'test'|'live';ready:boolean;legacy:boolean;manualAvailable:boolean;checkout:null|{fee_policy:FeePolicy;customer_fee_kobo:number;reference:string;status:string;mode:string;amount_kobo:number;kanti_fee_kobo:number;provider_fee_kobo:number|null}};
export default function OrderPayment({order,mode,canConfirm=false,initialIntent='record'}:{order:Order;mode:'test'|'live'|'unconfigured';canConfirm?:boolean;initialIntent?:'record'|'link'}) {
 const router=useRouter();
 const [intent,setIntent]=useState(initialIntent),[details,setDetails]=useState<Details|null>(null),[busy,setBusy]=useState(false),[url,setUrl]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const needsPayment=order.paymentStatus!=='paid'&&order.status!=='cancelled';
 const fees=estimateSharedFees(balanceDue(order),details?.checkout?.fee_policy??details?.feePolicy??'merchant');
 const unavailableReason=details?.unavailableReason??(mode==='unconfigured'?'server_setup':'settlement_account');
 useEffect(()=>{
  let active=true;
  fetch(`/api/paystack/order?id=${order.id}`).then(async response=>{const result=await response.json();if(!response.ok)throw new Error(result.error);if(active)setDetails(result);}).catch(error=>{if(active)setError(error.message);});
  return()=>{active=false;};
 },[order.id,order.revision,order.paymentStatus]);
 return <section className="space-y-4">
  <div className="rounded-xl border border-border p-4"><p className="text-sm text-ink-secondary">Still owed on this {order.openingDebt?'debt':'order'}</p><p className="text-2xl font-bold mt-1">{fmt(balanceDue(order))}</p></div>
  {notice&&<Message autoDismiss><p>{notice}</p><Link className="inline-block text-primary underline mt-2" href={merchantUrl("customer-debts",{id:order.customer.id})}>View customer balance →</Link></Message>}
  {order.paymentStatus==='paid'&&<Message>{order.simulated?'Test payment completed.':order.paymentMethod?'Payment received and recorded by your team.':'Payment confirmed. Bank settlement follows the payment provider’s schedule.'}</Message>}
  {order.status==='cancelled'&&<Message inline error>This order is cancelled.</Message>}
  {needsPayment&&<>
   <div role="group" aria-label="Payment actions" className="grid grid-cols-2 gap-2">{([['record','Record money received'],['link','Send payment link']] as const).map(([value,label])=><button key={value} aria-pressed={intent===value} onClick={()=>setIntent(value)} className={`min-h-14 rounded-xl border px-3 py-3 text-sm font-semibold ${intent===value?'border-primary bg-primary-soft text-primary':'border-border bg-surface'}`}>{label}</button>)}</div>
   {intent==='record'&&<>
    {!details&&!error&&<p role="status" className="text-sm">Loading payment options…</p>}
    {details?.manualAvailable?(canConfirm?<ManualPayment key={`${order.id}-${order.revision}`} order={order} onRecorded={(amount,remaining)=>setNotice(`${fmt(amount)} received. ${remaining>0?`${order.customer.name} still owes ${fmt(remaining)} on this ${order.openingDebt?'debt':'order'}.`:'This balance is fully paid.'}`)}/>:<Message>Ask an owner or admin to confirm payment after funds arrive.</Message>):details&&<Message>Another payment request exists. Reconcile that payment before accepting cash or a direct transfer to avoid duplicate collection.</Message>}
   </>}
   {intent==='link'&&<>
    <p className="text-sm text-ink-secondary">Send your customer the amount owed and payment instructions. Creating a link does not mark it paid.</p>
    <button className={`${buttonClass} w-full`} disabled={busy} onClick={async()=>{if(busy)return;setBusy(true);setError('');try{const result=await mutate('share',{id:order.id});if(!result.ok||!result.id)throw new Error(result.error||'Unable to generate link.');setUrl(`${window.location.origin}/o/${result.id}`);}catch(error){setError(error instanceof Error?error.message:'Unable to generate link.');}finally{setBusy(false);}}}>{busy?'Preparing link…':'Create customer payment link'}</button>
    {url&&<div className="rounded-xl border border-border p-4 space-y-3"><input readOnly aria-label="Customer payment link" value={url} className="w-full rounded-xl border border-border bg-surface p-3 text-sm"/><button className={buttonClass} onClick={async()=>{try{await navigator.clipboard.writeText(url);setNotice('Payment link copied.');}catch{setNotice('Select the link above and copy it manually.');}}}>Copy payment link</button><a className="block text-primary py-2" target="_blank" rel="noreferrer" href={`https://wa.me/${order.customer.phone.replace(/\D/g,'')}?text=${encodeURIComponent(`Your ${order.number} order: ${url}`)}`}>Send via WhatsApp</a></div>}
    <details className="rounded-xl border border-border p-4"><summary className="font-semibold cursor-pointer min-h-8">Accept payment online</summary><div className="space-y-3 mt-3">
     {mode==='test'&&<Message>Test payment mode — no money is collected. Use live mode to accept real online payments.</Message>}
     {details&&!details.ready&&!details.legacy&&<Message><p>{unavailableReason==='server_setup'?'Online payments have not been enabled for this app. Contact Kanti support to enable online payments.':`Your business has no online payment settlement account connected for ${(details.mode??mode)==='test'?'test':'live'} payments.`}</p>{unavailableReason==='settlement_account'&&(canConfirm?<Link className="inline-block mt-2 text-primary underline" href="/settings/business">Connect an online payment settlement account →</Link>:<p className="mt-2">Ask your business owner to connect the settlement account.</p>)}</Message>}
     <p className="text-sm">Payment provider: estimated processing fee {fmt(fees.provider)} + Kanti fee {fmt(fees.kanti)}. Estimated settlement: <strong>{fmt(Math.max(0,fees.net))}</strong>.</p><p className="text-xs text-ink-secondary">Customer total: {fmt(fees.total)}, including {fmt(fees.customer)} toward fees. Actual fees may differ by payment method. <a className="underline" href="https://paystack.com/pricing" target="_blank" rel="noreferrer">Payment provider pricing</a></p>
    </div></details>
   </>}
  </>}
  {details?.legacy&&<Message>This order uses the retired payment flow. Create a new order to collect payment.</Message>}
  {details?.checkout&&<div className="rounded-xl border border-border p-4 space-y-3"><p className="text-sm">Online {details.checkout.mode==='test'?'test ':''}payment · {details.checkout.status}</p><p className="text-sm">Customer total: {fmt(details.checkout.amount_kobo)} · Fee contribution: {fmt(details.checkout.customer_fee_kobo??0)}</p>{details.checkout.provider_fee_kobo!==null&&<p className="text-sm">Payment provider fee: {fmt(details.checkout.provider_fee_kobo)} · Kanti fee: {fmt(details.checkout.kanti_fee_kobo)}. Bank settlement follows the payment provider’s schedule.</p>}<button className={buttonClass} disabled={busy} onClick={async()=>{setBusy(true);setError('');try{const response=await fetch('/api/paystack/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference:details.checkout!.reference})});const result=await response.json();if(!response.ok)throw new Error(result.error);setNotice(result.paid?'Payment confirmed.':'Payment has not been confirmed yet.');if(result.paid){setDetails({...details,checkout:{...details.checkout!,status:'paid'}});router.refresh();}}catch(error){setError(error instanceof Error?error.message:'Unable to verify payment.');}finally{setBusy(false);}}}>Check payment status</button></div>}
  {error&&<Message error>{error}</Message>}
 </section>;
}
