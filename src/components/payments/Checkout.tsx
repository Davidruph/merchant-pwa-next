'use client';
import {useEffect,useState} from 'react';
import {Field,Message,buttonClass} from '@/components/ui/feedback';
import {fmt} from '@/components/merchant/ui';
import type {PaymentQuote} from '@/lib/paystack/fees';
export default function Checkout({token,mode}:{token:string;mode:'test'|'live'}){
 const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[quote,setQuote]=useState<PaymentQuote|null>(null),[accepted,setAccepted]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;fetch(`/api/paystack/quote?token=${encodeURIComponent(token)}`).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);if(active)setQuote(d.quote);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[token,refresh]);
 const checkoutMode=quote?.mode??mode;
 return <form className="rounded-2xl border border-border bg-surface p-4 space-y-4" onSubmit={async event=>{event.preventDefault();if(busy||!accepted||!quote)return;setBusy(true);setError('');try{const response=await fetch('/api/paystack/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,email,quote:{...quote,accepted:true}})});const result=await response.json();if(!response.ok){if(result.refreshQuote){setAccepted(false);setQuote(null);setRefresh(n=>n+1);}throw new Error(result.error);}window.location.assign(result.url);}catch(error){setError(error instanceof Error?error.message:'Checkout unavailable.');setBusy(false);}}}>
 <h2 className="font-semibold">Pay online</h2>{checkoutMode==='test'&&<Message>Test checkout — no real money is collected. Use Paystack test payment details.</Message>}
 {quote?<><dl className="space-y-2 text-sm"><div className="flex justify-between gap-3"><dt>Order total</dt><dd>{fmt(quote.order_amount_kobo)}</dd></div><div className="flex justify-between gap-3"><dt>Your online payment fee</dt><dd>{fmt(quote.customer_fee_kobo)}</dd></div><div className="flex justify-between gap-3 font-semibold border-t border-border pt-2"><dt>Total to pay</dt><dd>{fmt(quote.amount_kobo)}</dd></div></dl><p className="text-sm text-ink-secondary">{quote.fee_policy==='merchant'?'The merchant covers the payment fees.':quote.fee_policy==='shared'?'You contribute half of the estimated processing and Kanti fees. The merchant covers the remaining fees.':'Your additional charge covers the estimated processing and Kanti fees.'} Your displayed total is fixed. Direct transfer or cash avoids this online payment charge; bank charges may apply. Contact the merchant before paying another way if checkout has already started.</p></>:<p className="text-sm">{error?'Payment quote unavailable.':'Loading payment total…'}</p>}
 <Field label="Email for your payment receipt" name="email" type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)} disabled={busy}/>
 {quote&&<label className="flex items-start gap-3 text-sm"><input type="checkbox" required checked={accepted} disabled={busy} onChange={event=>setAccepted(event.target.checked)}/>I agree to pay {fmt(quote.amount_kobo)}, including the displayed online payment fee.</label>}
 {error&&<Message error>{error}</Message>}{!quote&&error&&<button type="button" className={buttonClass} onClick={()=>{setError('');setRefresh(n=>n+1);}}>Reload payment total</button>}
 <button className={`${buttonClass} w-full`} disabled={busy||!quote||!accepted}>{busy?'Opening checkout…':checkoutMode==='test'?'Open test checkout':'Pay securely'}</button>
 </form>;
}
