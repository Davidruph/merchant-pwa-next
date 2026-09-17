'use client';
import { useRef, useState } from 'react';
import { mutate, type ActionResult } from '@/lib/actions';
import { toKobo } from '@/lib/domain/schemas';
import type { Business, Customer, Preferences } from '@/lib/domain/types';
import { Field, Message, buttonClass, inputClass } from '@/components/ui/feedback';
type Kind = Parameters<typeof mutate>[0];
type FieldSpec = { name:string; label:string; value?:string; type?:string; placeholder?:string; required?:boolean };
export function DataForm({kind,fields,label,transform,onSaved}: {kind:Kind;fields:FieldSpec[];label:string;transform?:(values:Record<string,string>)=>unknown;onSaved?:()=>void}) {
  const lock=useRef(false);const [busy,setBusy]=useState(false);const [result,setResult]=useState<ActionResult|null>(null);
  return <form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(lock.current)return;const form=e.currentTarget;const values=Object.fromEntries(new FormData(form).entries()) as Record<string,string>;lock.current=true;setBusy(true);setResult(null);try{const response=await mutate(kind,transform?transform(values):values);setResult(response);if(response.ok){onSaved?.();if(['expense','invitation'].includes(kind))form.reset();}}catch(e){setResult({ok:false,error:e instanceof Error?e.message:'Unable to save. Please retry.'});}finally{lock.current=false;setBusy(false);}}}>
    <fieldset disabled={busy} className="space-y-4">{fields.map(f=><Field key={f.name} name={f.name} label={f.label} type={f.type ?? 'text'} defaultValue={f.value} placeholder={f.placeholder} required={f.required!==false} error={result?.fields?.[f.name]}/>)}
    {result && <Message error={!result.ok}>{result.ok?'Saved successfully.':result.error}</Message>}{result?.fields && Object.entries(result.fields).filter(([key])=>!fields.some(f=>f.name===key)).map(([key,value])=><Message key={key} error>{value}</Message>)}
    <button className={`${buttonClass} w-full`} disabled={busy}>{busy?'Saving…':label}</button></fieldset>
  </form>;
}
export function BusinessForm({business}: {business:Business}) {return <DataForm kind="business" label="Save business" fields={[{name:'name',label:'Business name',value:business.name},{name:'phone',label:'Business WhatsApp number',type:'tel',value:business.phone},{name:'sells',label:'What do you sell?',value:business.sells}]}/>;}
export function CustomerForm({customer,onSaved}: {customer?:Customer;onSaved?:()=>void}) {return <DataForm kind="customer" label={customer?'Save customer':'Add customer'} onSaved={onSaved} fields={[{name:'name',label:'Customer name',value:customer?.name},{name:'phone',label:'WhatsApp phone',type:'tel',value:customer?.phone ?? '+234'}]} transform={v=>({...v,...(customer?{id:customer.id}:{})})}/>;}
export function ExpenseForm() {
  const request=useRef<string|null>(null);
  return <DataForm kind="expense" label="Add expense" fields={[{name:'description',label:'What was this for?',placeholder:'e.g. Packaging supplies'},{name:'amount_kobo',label:'Amount (₦)',type:'text',placeholder:'0.00'},{name:'category',label:'Category',placeholder:'e.g. Supplies, transport, rent'},{name:'spent_on',label:'Date',type:'date',value:new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}]} transform={v=>{request.current??=crypto.randomUUID();return {...v,amount_kobo:toKobo(v.amount_kobo),request_id:request.current};}} onSaved={()=>{request.current=null;}}/>;
}
export function PreferencesForm({preferences}: {preferences:Preferences}) {
  const [value,setValue]=useState(preferences);const [busy,setBusy]=useState(false);const lock=useRef(false);const [result,setResult]=useState<ActionResult|null>(null);
  return <form onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);try{const response=await mutate('preferences',value);setResult(response);}catch{setResult({ok:false,error:'Couldn’t save. Please try again.'});}finally{lock.current=false;setBusy(false);}}}><fieldset disabled={busy} className="space-y-5">{(['notifications','payment_alerts','order_updates'] as const).map(key=><label key={key} className="flex items-center justify-between p-4 bg-surface rounded-2xl border border-border"><span className="capitalize text-sm">{key.replaceAll('_',' ')}</span><input type="checkbox" checked={value[key]} onChange={e=>setValue({...value,[key]:e.target.checked})} className="accent-primary w-5 h-5"/></label>)}<p className="text-xs text-ink-secondary">These preferences apply to in-app activity. Push notifications aren’t connected yet.</p><label className="block text-sm">Timezone<select className={`${inputClass} mt-2`} value={value.timezone} onChange={e=>setValue({...value,timezone:e.target.value as Preferences['timezone']})}><option value="Africa/Lagos">Lagos (WAT)</option><option value="UTC">UTC</option></select></label><p className="text-sm text-ink-secondary">Currency: NGN (₦)</p>{result && <Message error={!result.ok}>{result.ok?'Preferences saved.':result.error}</Message>}<button className={`${buttonClass} w-full`}>{busy?'Saving…':'Save preferences'}</button></fieldset></form>;
}

export function DeleteBusinessForm({name}: {name:string}) {
  const [expanded,setExpanded]=useState(false);
  return <div className="space-y-4"><h2 className="font-semibold text-danger">Delete business</h2><p className="text-sm text-ink-secondary">Permanently delete this business, its customers, orders, payment simulations, expenses, and team access. This cannot be undone. Your sign-in account remains available.</p>{expanded?<><p className="text-sm">Type <strong>{name}</strong> to confirm.</p><DataForm kind="deleteBusiness" label="Permanently delete business" fields={[{name:'confirmation',label:'Business name'}]} onSaved={()=>window.location.replace('/')}/><button className="text-primary text-sm" onClick={()=>setExpanded(false)}>Keep my business</button></>:<button className="rounded-xl bg-danger-soft text-danger px-5 py-3 font-semibold" onClick={()=>setExpanded(true)}>Delete business…</button>}</div>;
}
