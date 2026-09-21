'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
type InstallEvent = Event & { prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}> };
type State={prompt:InstallEvent|null;installed:boolean;dismissed:boolean;ios:boolean;android:boolean;chrome:boolean;embedded:boolean;ready:boolean;error:string};
let state:State={prompt:null,installed:false,dismissed:false,ios:false,android:false,chrome:false,embedded:false,ready:false,error:''};
const listeners=new Set<()=>void>();
function change(update:Partial<State>){state={...state,...update};listeners.forEach(listener=>listener());}
function subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
const initial=state;
function rememberDismissal(){try{localStorage.setItem('kanti-install-dismissed',String(Date.now()));}catch{}change({dismissed:true});}
export function PwaSupport(){
 useEffect(()=>{
  const mode=window.matchMedia('(display-mode: standalone)');
  const installed=()=>mode.matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone);
  let dismissed=false;let previouslyInstalled=false;
  try{dismissed=Date.now()-Number(localStorage.getItem('kanti-install-dismissed')??0)<7*86400000;previouslyInstalled=localStorage.getItem('kanti-installed')==='yes';}catch{}
  const agent=navigator.userAgent;
  change({android:/Android/i.test(agent),chrome:/CriOS/i.test(agent),embedded:/FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(agent),installed:installed()||previouslyInstalled,dismissed,ios:/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)});
  const prompt=(event:Event)=>{event.preventDefault();change({prompt:event as InstallEvent,installed:false});};
  const finish=()=>{try{localStorage.setItem('kanti-installed','yes');}catch{}change({installed:true,prompt:null});};
  const display=()=>{if(installed())finish();};
  window.addEventListener('beforeinstallprompt',prompt);window.addEventListener('appinstalled',finish);mode.addEventListener('change',display);
  if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(()=>change({ready:true})).catch(()=>change({error:'Installation setup failed. Reload while online and try again.'}));
  else change({error:'Installation requires a supported browser and a secure connection.'});
  return()=>{window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',finish);mode.removeEventListener('change',display);};
 },[]);
 return null;
}
export function InstallCard({compact=false}:{compact?:boolean}){
 const value=useSyncExternalStore(subscribe,()=>state,()=>initial);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 if(value.installed)return compact?null:<p className="text-sm text-primary">Kanti is installed on this device.</p>;
 if(compact&&(value.dismissed||!value.ready||(!value.prompt&&!value.ios&&!value.android)))return null;
 return <section className="rounded-2xl border border-border bg-surface p-4 space-y-3"><div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold">Install Kanti</h2><p className="text-sm text-ink-secondary mt-1">Keep your business one tap away on your home screen.</p></div>{compact&&<button type="button" aria-label="Dismiss install suggestion for seven days" className="min-h-11 min-w-11 text-ink-secondary" onClick={rememberDismissal}>×</button>}</div>{value.prompt?<button type="button" disabled={busy||!value.ready} className="rounded-xl bg-primary text-white px-4 py-3 text-sm font-semibold disabled:opacity-50" onClick={async()=>{
  if(!value.prompt||busy)return;setBusy(true);setMessage('');
  try{await value.prompt.prompt();const result=await value.prompt.userChoice;if(result.outcome==='dismissed')rememberDismissal();else{try{localStorage.setItem('kanti-installed','yes');}catch{}change({installed:true});}change({prompt:null});}
  catch{setMessage('The install prompt could not open. Use your browser’s install menu or try again.');change({prompt:null});}finally{setBusy(false);}
 }}>{busy?'Opening installer…':'Install Kanti'}</button>:<InstallGuide ios={value.ios} chrome={value.chrome} embedded={value.embedded}/>}{(value.error||message)&&<p role="status" className="text-sm text-ink-secondary">{message||value.error}</p>}</section>;
}

function ShareIcon(){
 return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="inline-block h-6 w-6 align-middle text-primary"><path d="M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/></svg>;
}
function InstallGuide({ios,chrome,embedded}:{ios:boolean;chrome:boolean;embedded:boolean}){
 const [copyMessage,setCopyMessage]=useState('');
 return <details className="group text-ink-secondary">
  <summary className="min-h-11 w-fit cursor-pointer rounded-xl bg-primary px-4 py-3 font-semibold text-white">Show me how to install</summary>
  <div className="mt-4 space-y-4 text-base leading-relaxed">
   {embedded&&<p className="rounded-xl bg-primary-soft p-3 text-primary">This looks like an in-app browser. Open Kanti in {ios?'Safari':'Chrome'} first using the app’s menu, or copy the website address below.</p>}
   {ios?<>
    <p>Use your browser’s buttons around the address bar. The Share button looks like this: <ShareIcon/> <span className="font-medium text-ink">a square with an upward arrow.</span></p>
    <ol className="list-decimal space-y-3 pl-6">
     <li>{chrome&&!embedded?<>In <strong>Chrome</strong>, tap <strong>Share</strong> to the right of the address bar.</>:<>In <strong>Safari</strong>, tap the <strong>More (…)</strong> or <strong>Page Menu</strong> button beside the address bar, then <strong>Share</strong>. On other layouts, tap the <ShareIcon/> Share button directly.</>}</li>
     <li>Scroll down the share sheet and choose <strong>Add to Home Screen</strong>.</li>
     <li>Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</li>
    </ol>
    <p className="text-sm">If Safari’s toolbar is hidden, scroll towards the top of the page to reveal it. If Add to Home Screen is missing in Safari’s share sheet, scroll to Edit Actions to add it.</p>
   </>:<ol className="list-decimal space-y-3 pl-6"><li>Open your browser’s <strong>menu (⋮)</strong>.</li><li>Choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>, then confirm.</li><li>If neither appears, open Kanti in Chrome on Android and try again.</li></ol>}
   <details className="rounded-xl border border-border p-3">
    <summary className="cursor-pointer py-2 font-medium text-ink">Still can’t find the browser buttons?</summary>
    <p className="mt-2">If you opened Kanti from WhatsApp, Instagram or another app, copy this address and paste it into {ios?'Safari':'your browser'}.</p>
    <button type="button" className="mt-3 min-h-11 rounded-xl border border-border px-4 py-2 font-semibold text-primary" onClick={async()=>{const url=window.location.origin;try{await navigator.clipboard.writeText(url);setCopyMessage('Website address copied. Paste it into '+(ios?'Safari.':'your browser.'));}catch{setCopyMessage('Copy this address: '+url);}}}>Copy website address</button>
    {copyMessage&&<p role="status" className="mt-2 break-all">{copyMessage}</p>}
   </details>
  </div>
 </details>;
}
