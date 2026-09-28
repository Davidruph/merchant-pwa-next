'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {mutate} from '@/lib/actions';
import {balanceDue} from '@/lib/domain/balances';
import {toKobo} from '@/lib/domain/schemas';
import type {Order} from '@/lib/domain/types';
import {Field,Message,buttonClass} from '@/components/ui/feedback';
import {fmt} from '@/components/merchant/ui';
export default function ManualPayment({order}:{order:Order}){
 const router=useRouter();const requestId=useRef<string|null>(null);const lock=useRef(false);const [amount,setAmount]=useState(String(balanceDue(order)/100));
 let amountKobo=Number.NaN;try{amountKobo=toKobo(amount);}catch{}
 const valid=Number.isFinite(amountKobo)&&amountKobo<=balanceDue(order)&&(amountKobo>0||order.total===0);
const [method,setMethod]=useState<'bank_transfer'|'cash'>('bank_transfer'),[confirmed,setConfirmed]=useState(false),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 if(done)return <Message>Payment recorded. The remaining balance has been updated.</Message>;
 return <form className="rounded-2xl border border-border p-4 space-y-4" onSubmit={async e=>{e.preventDefault();if(lock.current||!confirmed||!valid)return;lock.current=true;setBusy(true);setError('');try{const result=await mutate('manualPayment',{id:order.id,request_id:requestId.current??(requestId.current=crypto.randomUUID()),amount_kobo:amountKobo,method,confirmed,expected_total:order.total,expected_revision:order.revision,note});if(!result.ok)throw new Error(result.error);setDone(true);router.refresh();}catch(e){setError(e instanceof Error?e.message:'Unable to confirm payment.');}finally{lock.current=false;setBusy(false);}}}><h2 className="font-semibold">Record a payment received</h2><p className="text-sm text-ink-secondary">No Kanti transaction fee. Check your bank account or count the cash yourself. A screenshot is not confirmation. Your name, method and confirmation time will be recorded.</p><fieldset disabled={busy} className="space-y-3"><legend className="sr-only">Payment method</legend><p className="text-sm">Outstanding: {fmt(balanceDue(order))}</p><Field label="Amount received (₦)" name="amount_received" inputMode="decimal" required value={amount} onChange={e=>{setAmount(e.target.value);setConfirmed(false);requestId.current=null;}}/>{(['bank_transfer','cash'] as const).map(value=><label key={value} className="flex gap-3 text-sm"><input type="radio" name="manual_method" checked={method===value} onChange={()=>{setMethod(value);setConfirmed(false);requestId.current=null;}}/>{value==='cash'?'Cash':'Direct bank transfer'}</label>)}<Field label="Payment reference or note (optional)" name="payment_note" maxLength={200} value={note} onChange={e=>{setNote(e.target.value);requestId.current=null;}}/><label className="flex items-start gap-3 text-sm"><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I have received {amountKobo===balanceDue(order)?'the full ':''}{fmt(amountKobo)} {method==='cash'?'in cash':'in the business bank account'}.</label><button className={`${buttonClass} w-full`} disabled={busy||!confirmed||!valid}>{busy?'Recording…':'Confirm payment received'}</button></fieldset>{error&&<Message error>{error}</Message>}</form>;
}
