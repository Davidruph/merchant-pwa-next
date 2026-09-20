'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MerchantData, OrderItem } from '@/lib/domain/types';
import { editOrderSchema, toKobo } from '@/lib/domain/schemas';
import {navigationIntent} from '@/lib/workspace-history';
import { mutate } from '@/lib/actions';
import { merchantUrl } from '@/lib/navigation';
import { Field, Message, buttonClass } from '@/components/ui/feedback';
import SelectField from '@/components/ui/SelectField';
import ItemEditor from './ItemEditor';
import { TopBar, fmt } from './ui';
export default function EditOrder({data,onBack}:{data:MerchantData;onBack:()=>void}) {
 const order=data.order!;const router=useRouter();const lock=useRef(false);
 const [items,setItems]=useState<OrderItem[]>(order.items);const [customerId,setCustomerId]=useState(order.customer.id);
 const [method,setMethod]=useState(order.fulfilment);const [address,setAddress]=useState(order.address??'');const [fee,setFee]=useState(String(order.deliveryFee/100));
 const [busy,setBusy]=useState(false);const [uploading,setUploading]=useState(false);const [error,setError]=useState('');
 const editable=data.role!=='staff'&&order.status==='awaiting_payment'&&['unpaid','failed'].includes(order.paymentStatus);
 const customers=[order.customer,...data.customers.filter(customer=>customer.id!==order.customer.id)];
 let deliveryFee=0;try{deliveryFee=method==='delivery'?toKobo(fee):0;}catch{deliveryFee=NaN;}
 return <div><TopBar title={`Edit ${order.number}`} onBack={onBack}/><div className="p-4 space-y-4">{!editable?<Message>Only owners and admins can edit unpaid orders before fulfilment. Paid orders and pending payment requests are locked.</Message>:<form className="space-y-5" onSubmit={async event=>{
  event.preventDefault();if(lock.current||uploading)return;setError('');
  const parsed=editOrderSchema.safeParse({id:order.id,expected_revision:order.revision,customer_id:customerId,items:items.map(item=>({id:item.id,description:item.description,image_path:item.imagePath,quantity:item.quantity,unit_price_kobo:item.unitPrice})),fulfilment:method,address:method==='delivery'?address:'',delivery_fee_kobo:deliveryFee});
  if(!parsed.success){setError(parsed.error.issues[0].message);return;}
  lock.current=true;setBusy(true);
  try{const result=await mutate('editOrder',parsed.data);if(!result.ok){setError(result.error??'Could not save.');return;}navigationIntent('replace');router.replace(merchantUrl('order-detail',{id:order.id}));}
  catch{setError('Unable to save. Check your connection and try again.');}finally{lock.current=false;setBusy(false);}
 }}><fieldset disabled={busy} className="space-y-5"><Message>Changes update this order. If a teammate changes it or payment begins, reload before trying again.</Message><SelectField name="customer" label="Customer" value={customerId} onChange={setCustomerId} options={customers.map(customer=>({value:customer.id,label:customer.name}))}/><p className="text-xs text-ink-secondary">Showing the current customer and your most recent customers. Update customer contact details in Customers.</p><ItemEditor items={items} onChange={setItems} onUploading={setUploading}/><SelectField name="fulfilment" label="Fulfilment" value={method} onChange={value=>setMethod(value as 'delivery'|'pickup')} options={[{value:'pickup',label:'Pickup'},{value:'delivery',label:'Delivery'}]}/>{method==='delivery'&&<><Field label="Delivery address" name="address" required maxLength={500} value={address} onChange={event=>setAddress(event.target.value)}/><Field label="Delivery fee (₦)" name="fee" inputMode="decimal" value={fee} onChange={event=>setFee(event.target.value)}/></>}<p className="font-semibold text-right">Total {fmt(items.reduce((sum,item)=>sum+item.quantity*item.unitPrice,deliveryFee))}</p>{error&&<Message error>{error}</Message>}<button className={`${buttonClass} w-full`} disabled={busy||uploading}>{busy?'Saving changes…':'Save changes'}</button></fieldset></form>}</div></div>;
}
