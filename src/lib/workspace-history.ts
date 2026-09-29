// Record navigation intent, not business data. Never guess that browser history
// contains a safe destination when the app was opened directly or refreshed.
let entries:string[]=[];
let intent:'push'|'replace'|'pop'='push';
export function navigationIntent(next:typeof intent){intent=next;}
export function observeWorkspaceUrl(url:string){
 if(intent==='pop'){const index=entries.lastIndexOf(url);entries=index<0?[url]:entries.slice(0,index+1);}
 else if(intent==='replace'&&entries.length)entries=[...entries.slice(0,-1),url];
 else if(entries.at(-1)!==url)entries=[...entries,url].slice(-50);
 intent='push';
}
export function previousWorkspaceUrl(){return entries.at(-2);}
export function canReturnTo(previous:string|undefined,destination:string,view:string){
 if(!previous)return false;
 const path=previous.split('?')[0];
 return path===destination || (view==='order-detail' && /^\/(customers|money-owed)\/[^/]+$/.test(path));
}
