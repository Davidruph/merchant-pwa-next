'use client';
import {useEffect,useRef,useState} from 'react';
import type {Order,OrderStatus} from '@/lib/domain/types';
import {balanceDue} from '@/lib/domain/balances';
import {mutate} from '@/lib/actions';
import {merchantUrl} from '@/lib/navigation';
import {Message} from '@/components/ui/feedback';
import Link from './WorkspaceLink';
import {Btn,Icon,TopBar} from './ui';
import OrderCredit from './OrderCredit';

function ActionIcon({name}:{name:'payment'|'edit'|'receipt'|'activity'}) {
 const paths={payment:'M3 6h18v12H3z M3 10h18 M6 14h3',edit:'m15 5 4 4 M4 20l4-1L20 7a3 3 0 0 0-4-4L4 15z',receipt:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',activity:'M4 5h16 M4 12h16 M4 19h16'};
 return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export default function OrderToolbar({order,manager,busy,onBack,onPayment,onDelivery,onStatus}:{
 order:Order;manager:boolean;busy:boolean;onBack:()=>void;onPayment:()=>void;onDelivery:()=>void;onStatus:(status:OrderStatus)=>void;
}) {
 const toolbar=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),shareLock=useRef(false);
 const [open,setOpen]=useState(false),[panel,setPanel]=useState<'menu'|'credit'|'share'>('menu');
 const [url,setUrl]=useState(''),[sharing,setSharing]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const editable=manager&&order.status==='awaiting_payment'&&['unpaid','failed'].includes(order.paymentStatus);
 const canCredit=manager&&order.status!=='cancelled'&&order.paymentStatus!=='paid'&&!order.simulated;
 const canCancel=['awaiting_payment','processing','ready'].includes(order.status)&&!(balanceDue(order)>0&&((order.received??0)>0||order.creditAllowed));
 const next=order.status==='processing'?'Mark Ready':order.status==='ready'?(order.fulfilment==='delivery'?'Arrange Delivery':'Mark Picked Up'):order.status==='out_for_delivery'?'Mark Delivered':null;
 useEffect(()=>{
  if(!open)return;
  const element=dialog.current!;
  const overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=overflow;};
 },[open]);
 useEffect(()=>{if(dialog.current)dialog.current.scrollTop=0;},[panel]);
 function showActions(){setPanel('menu');setError('');setNotice('');setOpen(true);}
 function activity(){
  const heading=document.getElementById('order-activity');
  if(!heading)return;
  heading.style.scrollMarginTop=`${(toolbar.current?.getBoundingClientRect().height??180)+16}px`;
  heading.scrollIntoView({behavior:'instant',block:'start'});
  heading.focus({preventScroll:true});
 }
 async function share(){
  setPanel('share');if(url||shareLock.current)return;
  shareLock.current=true;setSharing(true);setError('');
  try{
   const result=await mutate('share',{id:order.id});
   if(!result.ok||!result.id)throw new Error(result.error||'Unable to create a link.');
   setUrl(`${window.location.origin}/o/${result.id}`);
  }catch(error){setError(error instanceof Error?error.message:'Unable to create a link.');}
  finally{shareLock.current=false;setSharing(false);}
 }
 const actionClass='order-toolbar-action';
 return <>
  <div ref={toolbar} className="order-toolbar sticky top-0 z-40 bg-canvas border-b border-border shadow-sm">
   <TopBar title={order.number} onBack={onBack}/>
   <nav aria-label="Order actions" className="grid grid-cols-5 gap-1 px-2 py-2">
    <button className={actionClass} disabled={busy} onClick={onPayment} aria-label={order.paymentStatus==='paid'||order.status==='cancelled'?'Payment details':'Request Payment'}><ActionIcon name="payment"/><span>Payment</span></button>
    {editable?<Link replace className={actionClass} aria-label="Edit order" aria-disabled={busy} onClick={e=>{if(busy)e.preventDefault();}} href={merchantUrl('order-edit',{id:order.id})}><ActionIcon name="edit"/><span>Edit</span></Link>:<button className={actionClass} disabled title={manager?'Editing is available before payment and fulfilment.':'Only owners and admins can edit orders.'}><ActionIcon name="edit"/><span>Edit</span></button>}
    <Link replace className={actionClass} aria-label="Business receipt" aria-disabled={busy} onClick={e=>{if(busy)e.preventDefault();}} href={merchantUrl('receipt',{id:order.id})}><ActionIcon name="receipt"/><span>Receipt</span></Link>
    <button className={actionClass} onClick={activity}><ActionIcon name="activity"/><span>Activity</span></button>
    <button className={actionClass} disabled={busy} onClick={showActions} aria-label="More order actions" aria-haspopup="dialog"><span aria-hidden="true"><Icon.More/></span><span>More</span></button>
   </nav>
   {next&&<div className="px-3 pb-3"><Btn full disabled={busy} onClick={()=>order.status==='ready'&&order.fulfilment==='delivery'?onDelivery():onStatus(order.status==='processing'?'ready':'delivered')}>{next}</Btn></div>}
  </div>
  <dialog ref={dialog} aria-labelledby="order-actions-title" className="order-actions-dialog" onClose={()=>setOpen(false)} onClick={event=>{if(event.target===event.currentTarget){const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)setOpen(false);}}}>
   <div className="sticky top-0 z-10 bg-surface flex items-center justify-between gap-3 border-b border-border p-4">
    <h2 id="order-actions-title" className="font-semibold">{panel==='credit'?'Credit terms':panel==='share'?'Share order':`Actions · ${order.number}`}</h2>
    <button type="button" className="min-h-11 px-3 rounded-xl border border-border text-sm font-semibold" onClick={()=>setOpen(false)}>Close</button>
   </div>
   <div className="p-4 space-y-3">
    {panel==='menu'&&<>
     {canCredit&&<Btn full variant="secondary" onClick={()=>setPanel('credit')}>{order.creditAllowed?'Manage credit / due date':'Sell on credit'}</Btn>}
     <Btn full variant="secondary" onClick={()=>void share()}>Create customer status link</Btn>
     <a className="flex items-center justify-center gap-2 min-h-12 rounded-xl border border-border text-sm font-semibold text-primary" href={`https://wa.me/${order.customer.phone.replace(/\D/g,'')}`}><Icon.WhatsApp/>Chat with customer</a>
     {!editable&&<p className="text-sm text-ink-secondary">{manager?'Editing is available for unpaid orders before fulfilment.':'Only owners and admins can edit orders and approve credit.'}</p>}
     {canCancel&&<div className="pt-3 border-t border-border"><Btn full variant="danger" disabled={busy} onClick={()=>{if(window.confirm('Cancel this order?')){setOpen(false);onStatus('cancelled');}}}>Cancel Order</Btn></div>}
    </>}
    {panel==='credit'&&canCredit&&<OrderCredit key={`${order.id}-${order.revision}`} order={order} onSaved={()=>setOpen(false)}/>}
    {panel==='share'&&<>
     <p className="text-sm text-ink-secondary">Anyone with this link can see the items and status for 30 days. Customer contact details stay private.</p>
     {sharing&&<p role="status">Preparing link…</p>}
     {url&&<><input className="w-full border border-border bg-canvas rounded-xl p-3 text-sm" readOnly aria-label="Customer status link" value={url}/><Btn full onClick={async()=>{try{await navigator.clipboard.writeText(url);setNotice('Link copied.');}catch{setNotice('Select the link above and copy it manually.');}}}>Copy link</Btn></>}
     {error&&<><Message error>{error}</Message><Btn full onClick={()=>void share()}>Try again</Btn></>}
     {notice&&<Message>{notice}</Message>}
    </>}
    {panel!=='menu'&&<Btn full variant="ghost" onClick={()=>setPanel('menu')}>All order actions</Btn>}
   </div>
  </dialog>
 </>;
}
