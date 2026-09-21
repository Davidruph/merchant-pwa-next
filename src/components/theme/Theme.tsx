'use client';
import { useEffect, useSyncExternalStore } from 'react';
type Preference='light'|'dark'|'system';
const key='kanti-theme';
const valid=(value:string|null|undefined):Preference=>value==='light'||value==='dark'?value:'system';
function apply(preference:Preference){
 const dark=preference==='dark'||(preference==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.documentElement.dataset.themePreference=preference;
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#101916':'#0C6B58');
 window.dispatchEvent(new Event('kanti-theme-change'));
}
function subscribe(callback:()=>void){window.addEventListener('kanti-theme-change',callback);return()=>window.removeEventListener('kanti-theme-change',callback);}
export function ThemeSupport(){
 useEffect(()=>{
  let preference=valid(document.documentElement.dataset.themePreference);
  try{preference=valid(localStorage.getItem(key));}catch{}
  apply(preference);
  const media=matchMedia('(prefers-color-scheme: dark)');
  const system=()=>apply(valid(document.documentElement.dataset.themePreference));
  const storage=(event:StorageEvent)=>{if(event.key===key||event.key===null)apply(valid(event.newValue));};
  media.addEventListener('change',system);window.addEventListener('storage',storage);
  return()=>{media.removeEventListener('change',system);window.removeEventListener('storage',storage);};
 },[]);
 return null;
}
export function ThemePicker(){
 const value=useSyncExternalStore(subscribe,()=>valid(document.documentElement.dataset.themePreference),()=> 'system' as Preference);
 return <label className="flex flex-wrap items-center gap-3 text-sm font-medium">Appearance
  <select className="min-h-11 rounded-xl border border-border bg-surface px-3 py-2 text-ink" value={value} onChange={event=>{const preference=valid(event.target.value);try{localStorage.setItem(key,preference);}catch{}apply(preference);}}>
   <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
  </select>
 </label>;
}
