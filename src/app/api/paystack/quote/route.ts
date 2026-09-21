import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {json,paymentMode} from '@/lib/paystack/server';
export async function GET(request:Request){
 const token=new URL(request.url).searchParams.get('token');
 if(!z.string().uuid().safeParse(token).success)return json({error:'Invalid order link.'},400);
 const db=await createClient();const {data,error}=await db.rpc('public_checkout_quote',{link_token:token,payment_mode:paymentMode()});
 if(error||!data)return json({error:'Online checkout is unavailable. Refresh the order or contact the merchant.'},409);
 return json({quote:data});
}
