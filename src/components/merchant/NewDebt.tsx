'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import type {Customer,MerchantData} from '@/lib/domain/types';
import {debtSchema,toKobo} from '@/lib/domain/schemas';
import {mutate} from '@/lib/actions';
import {merchantUrl} from '@/lib/navigation';
import {navigationIntent} from '@/lib/workspace-history';
import {Field,Message,buttonClass} from '@/components/ui/feedback';
import {Card,fmt} from './ui';
import {Pagination,Search} from './lists';
export default function NewDebt({data}:{data:MerchantData}) {
 const router=useRouter(),requestId=useRef<string|null>(null),lock=useRef(false);
 const [customer,setCustomer]=useState<Customer|null>(data.customer),[newCustomer,setNewCustomer]=useState(false);
 const [name,setName]=useState(''),[phone,setPhone]=useState(''),[description,setDescription]=useState(''),[amount,setAmount]=useState(''),[due,setDue]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(data.role==='staff')return <Message>Only the owner or an admin can add existing debts.</Message>;
 let kobo=0;try{kobo=toKobo(amount);}catch{}
 if(!customer&&!newCustomer)return <div className="space-y-4"><p className="text-sm text-ink-secondary">Who owes you? Choose a customer or add someone new.</p><button className={`${buttonClass} w-full`} onClick={()=>setNewCustomer(true)}>Add a new customer</button><Search data={data} placeholder="Customer name or phone"/>{data.customers.map(c=><button key={c.id} className="w-full text-left rounded-xl border border-border bg-surface p-4" onClick={()=>setCustomer(c)}><span className="block font-semibold">{c.name}</span><span className="text-sm text-ink-secondary">{c.phone}</span></button>)}{!data.customers.length&&<p className="text-sm text-ink-secondary">No customers found. Add a new customer above.</p>}<Pagination data={data}/></div>;
 return <form className="space-y-4" onSubmit={async event=>{
  event.preventDefault();if(lock.current)return;setError('');
  try{
   const payload=debtSchema.parse({request_id:requestId.current??(requestId.current=crypto.randomUUID()),...(customer?{customer_id:customer.id}:{customer:{name,phone}}),description,amount_kobo:toKobo(amount),due_on:due});
   lock.current=true;setBusy(true);const result=await mutate('openingDebt',payload);if(!result.ok||!result.id)throw new Error(result.error||'Could not add this debt.');
   navigationIntent('replace');router.replace(merchantUrl('order-detail',{id:result.id}));
  }catch(error){setError(error instanceof Error&&'issues' in error?'Check the customer details, description and amount.':error instanceof Error?error.message:'Unable to save this debt.');lock.current=false;setBusy(false);}
 }}><fieldset disabled={busy} className="space-y-4"><Card><p className="font-semibold">{customer?.name||'New customer'}</p><button type="button" className="text-primary text-sm mt-2 min-h-11" onClick={()=>{setCustomer(null);setNewCustomer(false);requestId.current=null;}}>Choose a different customer</button></Card>{newCustomer&&<><Field label="Customer name" name="name" required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/><Field label="Phone number" name="phone" type="tel" required value={phone} onChange={e=>setPhone(e.target.value)}/></>}
 <Field label="What is the debt for?" name="description" required minLength={2} maxLength={240} placeholder="e.g. Rice bought last month" value={description} onChange={e=>setDescription(e.target.value)}/>
 <Field label="Amount still owed (₦)" name="amount" inputMode="decimal" required placeholder="e.g. 25000" value={amount} onChange={e=>setAmount(e.target.value)}/>
 <p className="text-sm text-ink-secondary">Enter only the unpaid balance. Leave out any money they already paid. Do not add it again if the sale is already in Kanti.</p>
 <Field label="Payment due date (optional)" name="due" type="date" value={due} onChange={e=>setDue(e.target.value)}/>
 {kobo>0&&<p className="rounded-xl bg-primary-soft text-primary p-3 text-sm">{customer?.name||name||'This customer'} will owe {fmt(kobo)}. This records an existing debt, not a new sale or money received.</p>}
 <button className={`${buttonClass} w-full`} disabled={busy}>{busy?'Adding debt…':'Add debt'}</button></fieldset>{error&&<Message error>{error}</Message>}</form>;
}
