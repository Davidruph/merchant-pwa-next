'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {buttonClass,Message} from '@/components/ui/feedback';
export default function CheckPayment({reference}:{reference:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const router=useRouter();
 return <div className="space-y-2"><button className={buttonClass} disabled={busy} onClick={async()=>{if(busy)return;setBusy(true);setError('');try{const r=await fetch('/api/admin/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference})});const d=await r.json();if(!r.ok)throw new Error(d.error);router.refresh();}catch(e){setError(e instanceof Error?e.message:'Unable to check payment.');}finally{setBusy(false);}}}>{busy?'Checking provider…':'Compare with the payment provider'}</button>{error&&<Message error>{error}</Message>}</div>;
}
