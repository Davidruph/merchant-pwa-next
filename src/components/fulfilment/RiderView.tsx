'use client';
import {useState} from 'react';
import StatusBadge from './StatusBadge';
import {fulfilmentAction,refreshRiderAssignments} from '@/lib/fulfilment/actions';
import {signOut} from '@/lib/actions';
import {toKobo} from '@/lib/domain/schemas';
import {Message} from '@/components/ui/feedback';
import type {RiderDelivery,RiderHistory} from '@/lib/fulfilment/types';

const field='mt-1 w-full rounded-lg border border-border bg-surface p-3 text-ink';
const labels:Record<string,string>={assigned:'Assigned',out_for_delivery:'Out for delivery',delivered:'Delivered',failed:'Delivery failed',rescheduled:'Rescheduled',returned:'Returned',cancelled:'Cancelled'};
const actions:Record<string,string>={out_for_delivery:'Start delivery',delivered:'Mark delivered',failed:'Report failed delivery',rescheduled:'Reschedule delivery',returned:'Mark returned',cancelled:'Cancel delivery'};
const money=(value:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(value/100);

type Notice={text:string;error?:boolean};
export default function RiderView({deliveries,history={rows:[],count:0}}:{deliveries:RiderDelivery[];history?:RiderHistory}) {
 const [active,setActive]=useState(deliveries);
 const [completed,setCompleted]=useState(history);
 const [historyPage,setHistoryPage]=useState(1);
 const [tab,setTab]=useState<'active'|'completed'>('active');
 const [saving,setSaving]=useState(false);
 const [refreshing,setRefreshing]=useState(false);
 const [notice,setNotice]=useState<Notice|null>(null);
 const [checked,setChecked]=useState('');
 const busy=saving||refreshing;
 async function load(page:number) {
  const result=await refreshRiderAssignments(page);
  if(!result.ok||!result.deliveries||!result.history)throw new Error(result.error??'Could not refresh assignments.');
  setActive(result.deliveries);setCompleted(result.history);setHistoryPage(page);
  setChecked(new Date().toLocaleTimeString('en-NG',{hour:'2-digit',minute:'2-digit'}));
  return result.deliveries.length;
 }
 async function refresh(page=historyPage) {
  setRefreshing(true);setNotice(null);
  try {const count=await load(page);setNotice({text:`Assignments up to date. ${count} active ${count===1?'delivery':'deliveries'}.`});}
  catch(error){setNotice({text:error instanceof Error?error.message:'Could not refresh assignments. Try again.',error:true});}
  finally{setRefreshing(false);}
 }
 async function report(d:RiderDelivery,target:string,note:string,collected:number|null) {
  setSaving(true);setNotice(null);
  try {
   const result=await fulfilmentAction('report',{fid:d.id,expected_version:d.version,target,note,collected});
   if(!result.ok){setNotice({text:result.error??'Could not save the delivery update.',error:true});return;}
   const confirmation=target==='delivered'
    ? `ORD-${d.number} marked delivered.${d.collection_type==='cod'?' Your cash report is awaiting operations review.':''} Find it under Completed.`
    : `ORD-${d.number}: ${labels[target]??target}.`;
   try {await load(1);setNotice({text:confirmation});}
   catch {setNotice({text:`${confirmation} The list could not refresh. Tap Refresh assignments before making another update.`,error:true});}
  } catch {setNotice({text:'Could not confirm the update. Refresh assignments before trying again.',error:true});}
  finally{setSaving(false);}
 }
 return <main className="mx-auto min-h-screen max-w-xl space-y-4 bg-canvas p-4">
  <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-bold">My deliveries</h1><button className="text-primary" onClick={()=>signOut()}>Sign out</button></div>
  <p className="text-sm text-ink-secondary">Start the delivery, then tell your operations team what happened. Mark Delivered only after handing the order to the customer.</p>
  <div className="flex flex-wrap items-center justify-between gap-2"><button disabled={busy} aria-busy={refreshing} className="min-h-11 rounded-lg border border-border px-3 text-primary disabled:opacity-50" onClick={()=>refresh()}>{refreshing?'Checking assignments…':'Refresh assignments'}</button><span className="text-xs text-ink-secondary">{checked?`Last checked ${checked}`:'Check for new or reassigned orders'}</span></div>
  {notice&&<Message error={notice.error} autoDismiss>{notice.text}</Message>}
  <nav aria-label="Delivery lists" className="grid grid-cols-2 gap-2"><button aria-pressed={tab==='active'} onClick={()=>setTab('active')} className={`min-h-11 rounded-xl px-3 ${tab==='active'?'bg-primary text-white':'border border-border'}`}>Active ({active.length})</button><button aria-pressed={tab==='completed'} onClick={()=>setTab('completed')} className={`min-h-11 rounded-xl px-3 ${tab==='completed'?'bg-primary text-white':'border border-border'}`}>Completed ({completed.count})</button></nav>
  <details className="rounded-xl border border-border bg-surface p-4"><summary className="cursor-pointer font-medium">How payment works</summary><div className="mt-3 space-y-2 text-sm text-ink-secondary"><p><strong>Cash on delivery (COD):</strong> collect cash from the customer and report only cash you personally received. Operations reviews it; you then remit that cash to the business.</p><p><strong>Online checkout:</strong> the customer pays using the business’s existing Kanti payment link. Kanti verifies that payment separately.</p><p><strong>Transfer to the business:</strong> operations checks the bank transfer and records receipt in Kanti. A transfer screenshot is not confirmation.</p><p>Online payments and transfers directly to the business are not cash you hold. Enter 0 cash if you received none, add a note, and contact operations to confirm payment. Use the business’s payment instructions, not a personal rider account.</p></div></details>
  {tab==='active'&&<section aria-label="Active deliveries" className="space-y-4">{!active.length&&<p className="rounded-xl bg-surface p-5">No active assignments. Check Completed for finished deliveries, or refresh to check for new work.</p>}{active.map(d=><DeliveryCard key={`${d.id}-${d.version}`} delivery={d} busy={busy} onReport={report} onError={text=>setNotice({text,error:true})}/>)}</section>}
  {tab==='completed'&&<section aria-label="Completed deliveries" className="space-y-3"><p className="text-sm text-ink-secondary">Delivered, returned and cancelled assignments. Delivery status and payment review are separate.</p>{!completed.rows.length&&<p className="rounded-xl bg-surface p-5">No completed deliveries yet.</p>}{completed.rows.map(d=><article key={d.id} className="rounded-xl border border-border bg-surface p-4"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">ORD-{d.number} · {d.name}</h2><StatusBadge status={d.delivery_status} label={labels[d.delivery_status]}/></div>{d.completed_at&&<p className="mt-2 text-xs text-ink-secondary">{new Date(d.completed_at).toLocaleString('en-NG')}</p>}</article>)}<div className="flex justify-between gap-3">{historyPage>1&&<button disabled={busy} onClick={()=>refresh(historyPage-1)} className="min-h-11 text-primary">← Previous</button>}{historyPage*20<completed.count&&<button disabled={busy} onClick={()=>refresh(historyPage+1)} className="min-h-11 text-primary">Next →</button>}</div></section>}
 </main>;
}

function DeliveryCard({delivery:d,busy,onReport,onError}:{delivery:RiderDelivery;busy:boolean;onReport:(d:RiderDelivery,target:string,note:string,collected:number|null)=>Promise<void>;onError:(message:string)=>void}) {
 const [target,setTarget]=useState(d.delivery_status==='out_for_delivery'?'':'out_for_delivery');
 const needsCash=target==='delivered'&&d.collection_type==='cod';
 const needsReason=['failed','rescheduled','returned','cancelled'].includes(target);
 return <article className="space-y-3 rounded-2xl border border-border bg-surface p-5">
  <h2 className="font-semibold">ORD-{d.number} · {d.name}</h2><StatusBadge status={d.delivery_status} label={labels[d.delivery_status]}/>
  <a className="inline-block rounded-lg bg-primary-soft px-4 py-2 text-primary" href={`tel:${d.phone}`}>Call {d.phone}</a><p>{d.address}</p><ul>{d.items.map((i,index)=><li key={index}>{i.quantity} × {i.description}</li>)}</ul>
  <p className="font-semibold">{d.collection_type==='cod'?(d.expected_kobo===0?'Payment already recorded — no further collection expected':`${money(d.expected_kobo)} still due`):'Payment handled by operations'}</p>
  {d.collection_type==='cod'&&d.expected_kobo>0&&<p className="text-sm text-ink-secondary">Check with operations if the customer says they paid online or transferred to the business.</p>}
  {d.delivery_notes&&<p>{d.delivery_notes}</p>}
  <form className="space-y-3" onSubmit={async e=>{
   e.preventDefault();const f=new FormData(e.currentTarget);
   try {
    const collected=needsCash?toKobo(String(f.get('amount'))):null;
    if(collected!==null&&collected!==d.expected_kobo&&!window.confirm('Cash received differs from the amount due. Send this difference to operations for review?'))return;
    await onReport(d,target,String(f.get('note')??''),collected);
   } catch(error){onError(error instanceof Error?error.message:'Check the delivery details.');}
  }}>
   <label className="block">Delivery update<select required name="target" value={target} onChange={e=>setTarget(e.target.value)} className={field}><option value="" disabled>Choose what happened</option>{(d.delivery_status==='out_for_delivery'?['delivered','failed','rescheduled','returned']:['out_for_delivery','rescheduled','returned','cancelled']).map(s=><option key={s} value={s}>{actions[s]}</option>)}</select></label>
   {needsCash&&<label className="block">Cash you received (₦)<input name="amount" required inputMode="decimal" placeholder="Enter actual cash, including 0" className={field}/><span className="mt-1 block text-xs text-ink-secondary">Exclude online payments and transfers directly to the business. Enter 0 if you received no cash.</span></label>}
   <label className="block">{needsReason?'Reason (required)':'Delivery note (optional)'}<textarea name="note" required={needsReason} minLength={needsReason?3:undefined} maxLength={500} rows={2} className={field}/></label>
   <p className="text-xs text-ink-secondary">{target==='delivered'?'This records that you handed over the order. Any cash report still needs operations review.':target==='out_for_delivery'?'Operations must verify payment or approve delivery before payment before you can start.':'This updates the delivery status and saves your note for operations.'}</p>
   <button disabled={busy||!target} className="w-full rounded-lg bg-primary p-3 font-semibold text-white disabled:opacity-50">{busy?'Saving…':actions[target]??'Choose a delivery update'}</button>
  </form>
 </article>;
}
