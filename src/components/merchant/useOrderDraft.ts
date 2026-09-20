'use client';
import { useSyncExternalStore } from 'react';
import type { Customer, OrderItem } from '@/lib/domain/types';
export type OrderDraft = { customer: Customer | null; items: OrderItem[]; requestId?:string; fulfilment?:{method:"delivery"|"pickup";address:string;fee:number} };
const EMPTY: OrderDraft = {customer:null,items:[]};
const EVENT='kanti-order-draft';
function subscribe(notify:()=>void) { window.addEventListener(EVENT,notify);window.addEventListener('storage',notify);return ()=>{window.removeEventListener(EVENT,notify);window.removeEventListener('storage',notify);}; }
const memory = new Map<string,string>();
export function useOrderDraft(userId:string,businessId:string) {
 const key=`kanti-draft:${userId}:${businessId}`;
 const raw=useSyncExternalStore(subscribe,()=>{try{return sessionStorage.getItem(key)??memory.get(key)??null;}catch{return memory.get(key)??null;}},()=>null);
 let draft=EMPTY;
 try { if(raw) { const saved=JSON.parse(raw); if(saved.customer && Array.isArray(saved.items)) draft=saved; } } catch {}
 function setDraft(next:OrderDraft) { const data=JSON.stringify(next);memory.set(key,data);try{sessionStorage.setItem(key,data);}catch{}window.dispatchEvent(new Event(EVENT)); }
 return [draft,setDraft] as const;
}

export function clearOrderDrafts(){memory.clear();try{for(let index=sessionStorage.length-1;index>=0;index--){const key=sessionStorage.key(index);if(key?.startsWith('kanti-draft:'))sessionStorage.removeItem(key);}}catch{}window.dispatchEvent(new Event(EVENT));}
