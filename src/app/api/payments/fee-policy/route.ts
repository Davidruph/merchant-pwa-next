import {requireMerchant} from '@/lib/auth';
import {json} from '@/lib/paystack/server';
export async function GET(){
 const {db,businessId}=await requireMerchant();
 const {data,error}=await db.from('businesses').select('fee_policy').eq('id',businessId).single();
 return json(error?{error:'Unable to load fee settings.'}:{policy:data.fee_policy},error?503:200);
}
