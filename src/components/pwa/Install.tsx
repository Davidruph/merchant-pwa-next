'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
type InstallEvent = Event & { prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}> };
type State={prompt:InstallEvent|null;installed:boolean;dismissed:boolean;ios:boolean;ready:boolean;error:string};
let state:State={prompt:null,installed:false,dismissed:false,ios:false,ready:false,error:''};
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
  change({installed:installed()||previouslyInstalled,dismissed,ios:/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)});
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
 if(compact&&(value.dismissed||!value.ready||(!value.prompt&&!value.ios)))return null;
 return <section className="rounded-2xl border border-border bg-surface p-4 space-y-3"><div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold">Install Kanti</h2><p className="text-sm text-ink-secondary mt-1">Keep your business one tap away on your home screen.</p></div>{compact&&<button type="button" aria-label="Dismiss install suggestion for seven days" className="min-h-11 min-w-11 text-ink-secondary" onClick={rememberDismissal}>×</button>}</div>{value.prompt?<button type="button" disabled={busy||!value.ready} className="rounded-xl bg-primary text-white px-4 py-3 text-sm font-semibold disabled:opacity-50" onClick={async()=>{
  if(!value.prompt||busy)return;setBusy(true);setMessage('');
  try{await value.prompt.prompt();const result=await value.prompt.userChoice;if(result.outcome==='dismissed')rememberDismissal();else{try{localStorage.setItem('kanti-installed','yes');}catch{}change({installed:true});}change({prompt:null});}
  catch{setMessage('The install prompt could not open. Use your browser’s install menu or try again.');change({prompt:null});}finally{setBusy(false);}
 }}>{busy?'Opening installer…':'Install Kanti'}</button>:<p className="text-sm text-ink-secondary">{value.ios?'In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.':'Open your browser’s menu and look for Install app or Add to Home Screen. If absent, this browser may not support installation.'}</p>}{(value.error||message)&&<p role="status" className="text-sm text-ink-secondary">{message||value.error}</p>}</section>;
}
