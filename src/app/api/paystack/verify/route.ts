import {z} from 'zod';
import {readBody,json,sameOrigin,verifyPayment} from '@/lib/paystack/server';
export const runtime='nodejs';
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'Invalid origin.'},403);
 try{const {reference}=z.object({reference:z.string().regex(/^kanti-[0-9a-f-]{36}$/)}).parse(JSON.parse(await readBody(request)));return json(await verifyPayment(reference,true));}
 catch(error){return json({error:error instanceof z.ZodError?'Invalid reference.':error instanceof Error?error.message:'Could not confirm payment.'},400);}
}
