'use client';
import {useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {createReport,replyReport} from '@/lib/support/actions';
import {Message,inputClass,buttonClass} from '@/components/ui/feedback';
export default function SupportForm({ticketId,admin=false,status='open',orders=[]}:{ticketId?:string;admin?:boolean;status?:string;orders?:{id:string;number:number}[]}){
 const [pending,start]=useTransition();const [error,setError]=useState('');const [saved,setSaved]=useState(false);const router=useRouter();
 return <form className="space-y-4" onSubmit={event=>{event.preventDefault();const form=event.currentTarget;const values=Object.fromEntries(new FormData(form));setError('');setSaved(false);start(async()=>{try{const result=ticketId?await replyReport({tid:ticketId,body:values.body,...(admin?{status:values.status}:{})},admin):await createReport(values);if(result.error){setError(result.error);return;}form.reset();if('id' in result&&result.id)router.push(`/support?ticket=${result.id}`);else {setSaved(true);router.refresh();}}catch{setError('Unable to save. Please try again.');}});}}>
 {error&&<Message error>{error}</Message>}{saved&&<Message autoDismiss>Reply sent.</Message>}
 {!ticketId&&<><label className="block text-sm">Category<select name="category" className={inputClass}><option value="payment">Payment</option><option value="order">Order</option><option value="account">Account</option><option value="technical">Technical problem</option><option value="other">Other</option></select></label><label className="block text-sm">Subject<input required name="subject" minLength={3} maxLength={120} className={inputClass}/></label><label className="block text-sm">Related order (optional)<select name="oid" className={inputClass}><option value="">No order selected</option>{orders.map(o=><option key={o.id} value={o.id}>ORD-{String(o.number).padStart(4,'0')}</option>)}</select><span className="text-xs text-ink-secondary">Latest 100 orders. For an older order, include its number in your description.</span></label></>}
 <label className="block text-sm">{ticketId?'Your reply':'Describe the problem'}<textarea required name={ticketId?'body':'description'} minLength={ticketId?1:10} maxLength={4000} rows={5} className={`${inputClass} min-h-32 py-3 resize-y`}/></label>
 {admin&&<label className="block text-sm">Status<select name="status" defaultValue={status} className={inputClass}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label>}
 <p className="text-xs text-ink-secondary">Your business team and Kanti support can see this conversation. Don’t include passwords, sign-in codes or card details.</p><button disabled={pending} className={buttonClass}>{pending?'Sending…':ticketId?'Send reply':'Submit report'}</button>
 </form>;
}
