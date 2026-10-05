import {batch,delivery} from './fulfilment-fixture';
export async function fulfilmentAction(kind:string,input:unknown){
 localStorage.setItem('fulfilment-action',JSON.stringify({kind,input}));
 if(localStorage.getItem('fulfilment-error'))return {ok:false,error:'Could not save. Refresh and try again.'};
 if(kind==='report'&&(input as {target:string}).target==='delivered')localStorage.setItem('rider-completed','yes');
 return {ok:true};
}
export async function correctImportRow(input:unknown){localStorage.setItem('fulfilment-action',JSON.stringify({kind:'correct',input}));return {ok:true};}
export async function refreshImportProgress(){return {ok:true,batches:[{...batch,...JSON.parse(localStorage.getItem('import-progress')??'{}')}]};}
export async function refreshRiderAssignments(){
 if(localStorage.getItem('rider-completed'))return {ok:true,deliveries:[],history:{rows:[{...delivery,delivery_status:'delivered'}],count:1}};
 return {ok:true,deliveries:JSON.parse(localStorage.getItem('rider-assignments')??JSON.stringify([delivery])),history:{rows:[],count:0}};
}
