'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {mutate} from '@/lib/actions';
import type {Order} from '@/lib/domain/types';
import {Field,Message,buttonClass} from '@/components/ui/feedback';
export default function OrderCredit({order,onSaved}:{order:Order;onSaved?:()=>void}) {
 const router=useRouter();const lock=useRef(false);
 const [due,setDue]=useState(order.dueOn??''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(order.paymentStatus==='paid'||order.status==='cancelled'||order.simulated)return null;
 return <form className="rounded-2xl border border-border p-4 space-y-3" onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const result=await mutate('credit',{id:order.id,expected_revision:order.revision,due_on:due});if(!result.ok)throw new Error(result.error);router.refresh();onSaved?.();}catch(error){setError(error instanceof Error?error.message:'Unable to approve credit.');}finally{lock.current=false;setBusy(false);}}}><h2 className="font-semibold">{order.creditAllowed?'Credit terms':'Sell on credit'}</h2><p className="text-sm text-ink-secondary">Approve preparation and delivery before full payment. The outstanding amount stays on this customer’s balance. An existing online checkout must be reconciled first.</p><fieldset disabled={busy} className="space-y-3"><Field label="Payment due date (optional)" name="due_on" type="date" value={due} onChange={e=>setDue(e.target.value)}/><button className={`${buttonClass} w-full`}>{busy?'Saving…':order.creditAllowed?'Update due date':'Approve fulfilment on credit'}</button></fieldset>{error&&<Message error>{error}</Message>}</form>;
}
