'use client';
import {useCallback,useEffect,useState} from 'react';
import {Message,buttonClass} from '@/components/ui/feedback';
export default function PaymentReturn({reference}:{reference:string}){
 const [state,setState]=useState({busy:true,paid:false,message:'Confirming your payment…'});
 const verify=useCallback(async()=>{setState({busy:true,paid:false,message:'Confirming your payment…'});try{const response=await fetch('/api/paystack/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference})});const result=await response.json();if(!response.ok)throw new Error(result.error);setState({busy:false,paid:result.paid,message:result.paid?'Payment confirmed. Your merchant can now prepare your order.':'Payment has not been confirmed yet. If you have paid, check again shortly.'});}catch(error){setState({busy:false,paid:false,message:error instanceof Error?error.message:'Could not check payment.'});}},[reference]);
 useEffect(()=>{const timer=setTimeout(()=>void verify(),0);return()=>clearTimeout(timer);},[verify]); // verification is idempotent
 return <div className="space-y-4"><Message>{state.message}</Message>{!state.paid&&<button className={buttonClass} disabled={state.busy} onClick={()=>void verify()}>Check payment again</button>}<p className="text-sm text-ink-secondary">You can return to the order link your merchant sent you.</p></div>;
}
