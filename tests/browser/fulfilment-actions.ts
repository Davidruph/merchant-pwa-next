export async function fulfilmentAction(kind:string,input:unknown){localStorage.setItem('fulfilment-action',JSON.stringify({kind,input}));return {ok:true};}
export async function correctImportRow(input:unknown){localStorage.setItem('fulfilment-action',JSON.stringify({kind:'correct',input}));return {ok:true};}
