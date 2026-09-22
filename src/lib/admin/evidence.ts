// Do not report a complete refund/dispute total when provider data is partial.
export function summarizeEvidence(value:unknown,transactionId:string,kind:'refund'|'dispute'):{count:number;amount:number}|null{
 if(!Array.isArray(value)||value.length>=100)return null;
 let amount=0;
 for(const row of value){
  if(!row||typeof row!=='object')return null;
  const tx=row.transaction;const id=typeof tx==='object'&&tx!==null?tx.id:tx;
  if(String(id)!==transactionId)return null;
  if(kind==='refund'){
   if(!Number.isSafeInteger(row.amount)||row.amount<0||row.currency!=='NGN'||typeof row.status!=='string')return null;
   if(row.status==='processed')amount+=row.amount;
  }
 }
 return {count:value.length,amount};
}
