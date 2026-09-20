'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import type { OrderItem } from '@/lib/domain/types';
import { inputClass, Message } from '@/components/ui/feedback';
import { MoneyInput } from './order-screens';
import { fmt } from './ui';
export const itemImageUrl=(path:string)=>`/api/item-images?path=${encodeURIComponent(path)}`;
export function ItemImage({item}:{item:OrderItem}) {return item.imagePath?<Image unoptimized src={itemImageUrl(item.imagePath)} alt={item.description||'Order item photograph'} width={120} height={120} className="h-24 w-24 rounded-xl border border-border object-cover"/>:null;}
export default function ItemEditor({items,onChange,onUploading}:{items:OrderItem[];onChange:(items:OrderItem[])=>void;onUploading:(busy:boolean)=>void}) {
 const [uploading,setUploading]=useState<number|null>(null);const [error,setError]=useState('');const lock=useRef(false);
 function update(index:number,change:Partial<OrderItem>){onChange(items.map((item,i)=>i===index?{...item,...change}:item));}
 return <div className="space-y-4"><fieldset disabled={uploading!==null} className="space-y-4">{items.map((item,index)=><div key={item.id??item.clientKey??index} className="rounded-2xl border border-border bg-surface p-4 space-y-3">
  <div className="flex justify-between items-center"><h3 className="text-sm font-semibold">Item {index+1}</h3><button type="button" aria-label={`Remove item ${index+1}`} disabled={items.length===1} className="min-h-11 text-sm text-danger disabled:opacity-40" onClick={()=>onChange(items.filter((_,i)=>i!==index))}>Remove</button></div>
  <label className="block text-sm">Item name <span className="text-ink-secondary">(optional with an image)</span><input className={`${inputClass} mt-1`} maxLength={240} value={item.description} placeholder="What is the item?" onChange={event=>update(index,{description:event.target.value})}/></label>
  <ItemImage item={item}/>
  <label className="block text-sm">{uploading===index?'Uploading image…':'Attach image (optional)'}<input type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm mt-2 file:mr-3 file:rounded-lg file:border-0 file:bg-primary-soft file:p-2 file:text-primary" onChange={async event=>{
   const file=event.target.files?.[0];event.target.value='';if(!file||lock.current)return;
   if(file.size>5*1024*1024){setError('Choose an image smaller than 5 MB.');return;}
   lock.current=true;setUploading(index);onUploading(true);setError('');
   try{const body=new FormData();body.set('image',file);const response=await fetch('/api/item-images',{method:'POST',body});const result=await response.json();if(!response.ok||!result.path)throw new Error(result.error??'Upload failed.');update(index,{imagePath:result.path});}
   catch(error){setError(error instanceof Error?error.message:'Upload failed. Try again.');}
   finally{lock.current=false;setUploading(null);onUploading(false);}
  }}/></label>
  {item.imagePath&&<button type="button" className="text-sm text-danger min-h-11" onClick={()=>update(index,{imagePath:undefined})}>Remove image</button>}
  <div className="grid grid-cols-[1fr_2fr] gap-3"><label className="text-sm min-w-0">Quantity<input type="number" inputMode="numeric" min={1} max={10000} step={1} className={`${inputClass} mt-1`} value={item.quantity} onChange={event=>update(index,{quantity:Number(event.target.value)})}/></label><div className="min-w-0"><p className="text-sm mb-1">Unit price (₦)</p><MoneyInput label={`Item ${index+1} unit price in naira`} value={item.unitPrice} onChange={unitPrice=>update(index,{unitPrice})}/></div></div>
  <p className="text-right text-sm tabular">{fmt(item.quantity*item.unitPrice)}</p>
 </div>)}<button type="button" disabled={items.length>=100} className="min-h-12 w-full rounded-xl border border-dashed border-primary text-primary font-semibold disabled:opacity-50" onClick={()=>onChange([...items,{clientKey:crypto.randomUUID(),description:'',quantity:1,unitPrice:0}])}>+ Add item</button></fieldset>{error&&<Message error>{error}</Message>}<p className="text-xs text-ink-secondary">JPEG, PNG or WebP · up to 5 MB. Photos are resized and stored privately.</p></div>;
}
