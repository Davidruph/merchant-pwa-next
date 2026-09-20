import {useSyncExternalStore} from 'react';
export const changed=()=>window.dispatchEvent(new Event('test-navigation'));
function subscribe(callback:()=>void){window.addEventListener('test-navigation',callback);window.addEventListener('popstate',callback);return()=>{window.removeEventListener('test-navigation',callback);window.removeEventListener('popstate',callback);};}
export function usePathname(){return useSyncExternalStore(subscribe,()=>location.pathname,()=>'/dashboard');}
export function useSearchParams(){return new URLSearchParams(useSyncExternalStore(subscribe,()=>location.search,()=>''));}
const router={push:(url:string)=>{history.pushState({},'',url);changed();},replace:(url:string)=>{history.replaceState({},'',url);changed();},back:()=>history.back(),prefetch:()=>{},refresh:changed};
export function useRouter(){return router;}

export function useParams(){return {};}
