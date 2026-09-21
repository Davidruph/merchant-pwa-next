import PaymentReturn from '@/components/payments/PaymentReturn';
import {paymentMode} from '@/lib/paystack/server';
export const metadata={title:'Payment confirmation · Kanti',robots:{index:false,follow:false}};
export default async function PaymentReturnPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const {reference}=await searchParams;
 return <main className="mx-auto max-w-lg px-5 py-16 space-y-5"><h1 className="text-2xl font-bold">Payment confirmation</h1>{paymentMode()==='test'&&<p className="text-warning">Paystack test mode — no money moved.</p>}{reference&&/^kanti-[0-9a-f-]{36}$/.test(reference)?<PaymentReturn reference={reference}/>:<p>Missing payment reference. Please reopen your order link.</p>}</main>;
}
