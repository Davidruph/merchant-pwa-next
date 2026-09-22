'use client';
import {useState} from 'react';
import {signOut} from '@/lib/actions';
export default function AdminSignOut(){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <div><button className="text-sm underline min-h-11" disabled={busy} onClick={async()=>{setBusy(true);setError('');const result=await signOut();if(!result.ok){setError(result.error??'Unable to sign out.');setBusy(false);}}}>{busy?'Signing out…':'Sign out'}</button>{error&&<p role="alert" className="text-sm">{error}</p>}</div>;
}
