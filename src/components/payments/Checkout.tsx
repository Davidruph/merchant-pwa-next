'use client';
import {useState} from 'react';
import {Field,Message,buttonClass} from '@/components/ui/feedback';
export default function Checkout({token,mode}:{token:string;mode:'test'|'live'}){
 const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 return <form className="rounded-2xl border border-border bg-surface p-4 space-y-4" onSubmit={async event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');try{const response=await fetch('/api/paystack/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,email})});const result=await response.json();if(!response.ok)throw new Error(result.error);window.location.assign(result.url);}catch(error){setError(error instanceof Error?error.message:'Checkout unavailable.');setBusy(false);}}}>
 <h2 className="font-semibold">Pay for your order</h2>{mode==='test'&&<Message>Test checkout — no real money is collected. Use Paystack test payment details.</Message>}
 <Field label="Email for your payment receipt" name="email" type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)} disabled={busy}/>
 <p className="text-sm text-ink-secondary">Continue to Paystack’s secure checkout. The merchant bears the processing and Kanti fees.</p>{error&&<Message error>{error}</Message>}
 <button className={`${buttonClass} w-full`} disabled={busy}>{busy?'Opening checkout…':mode==='test'?'Open test checkout':'Pay securely'}</button>
 </form>;
}
