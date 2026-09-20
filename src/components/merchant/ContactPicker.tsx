'use client';
import { useState } from 'react';
type Contact = {name?:string[];tel?:string[]};
export default function ContactPicker({onSelect}:{onSelect:(contact:{name:string;phone:string})=>void}) {
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 return <div><button type="button" disabled={busy} className="min-h-11 text-primary text-sm font-semibold disabled:opacity-50" onClick={async()=>{
  const contacts=(navigator as Navigator & {contacts?:{select:(properties:string[],options:{multiple:boolean})=>Promise<Contact[]>}}).contacts;
  if(!window.isSecureContext||!contacts){setMessage('Contact selection is unavailable in this browser. Type or paste the name and phone number below.');return;}
  setBusy(true);setMessage('');
  try{const selected=await contacts.select(['name','tel'],{multiple:false});if(selected[0]){onSelect({name:selected[0].name?.[0]??'',phone:(selected[0].tel?.[0]??'').replace(/[\u200e\u200f\u202a-\u202e]/g,'').trim()});setMessage('Contact selected. Check the name and phone number before saving.');}}
  catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setMessage('Contacts could not be opened. You can still type or paste the details.');}
  finally{setBusy(false);}
 }}>{busy?'Opening contacts…':'Choose from phone contacts'}</button>{message&&<p role="status" className="text-xs text-ink-secondary mb-3">{message}</p>}</div>;
}
