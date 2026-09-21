// Standard Nigerian local checkout pricing. Actual provider fees remain authoritative.
export function estimateLocalFees(amountKobo:number){
 const provider=Math.min(200000,Math.floor((amountKobo*15+500)/1000)+(amountKobo>=250000?10000:0));
 return {provider,kanti:5000,net:amountKobo-provider-5000};
}
export type FeePolicy='merchant'|'shared'|'customer';
export type PaymentQuote={mode:'test'|'live';fee_policy:FeePolicy;order_amount_kobo:number;customer_fee_kobo:number;amount_kobo:number;provider_fee_kobo:number;kanti_fee_kobo:number;merchant_net_kobo:number;revision:number};
export function estimateSharedFees(orderAmount:number,policy:FeePolicy){
 let contribution=0;const share=policy==='shared'?0.5:policy==='customer'?1:0;
 for(let i=0;i<30;i++){
  const fees=estimateLocalFees(orderAmount+contribution);const next=Math.ceil((fees.provider+fees.kanti)*share);
  if(next===contribution)return {customer:contribution,total:orderAmount+contribution,...fees};
  contribution=next;
 }
 throw new Error('Unable to calculate fee estimate.');
}
