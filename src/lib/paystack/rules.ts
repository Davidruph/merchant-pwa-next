import {createHmac,timingSafeEqual} from 'node:crypto';
export const KANTI_FEE_KOBO=5000;
export function validSignature(raw:string,signature:string|null,secret:string){
 if(!signature||! /^[a-f0-9]{128}$/i.test(signature))return false;
 const expected=createHmac('sha512',secret).update(raw).digest();return timingSafeEqual(expected,Buffer.from(signature,'hex'));
}
export function validCheckoutUrl(value:unknown):value is string{try{const url=new URL(String(value));return url.protocol==='https:'&&url.hostname==='checkout.paystack.com'&&!url.username&&!url.password;}catch{return false;}}
export type Checkout={reference:string;mode:'test'|'live';amount_kobo:number;subaccount_code:string;email:string;authorization_url:string|null;status:string};
export function matchesPayment(payment:Record<string,unknown>,checkout:Checkout){
 return payment.status==='success'&&payment.reference===checkout.reference&&payment.domain===checkout.mode&&payment.currency==='NGN'&&Number.isSafeInteger(payment.amount)&&payment.amount===Number(checkout.amount_kobo)&&Number.isSafeInteger(payment.fees)&&Number(payment.fees)>=0&&Number(payment.fees)+KANTI_FEE_KOBO<=Number(checkout.amount_kobo)&&((typeof payment.id==='number'&&Number.isSafeInteger(payment.id)&&payment.id>0)||(typeof payment.id==='string'&&/^[1-9][0-9]*$/.test(payment.id)));
}
