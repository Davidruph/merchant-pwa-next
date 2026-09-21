import {requireMerchant} from '@/lib/auth';
export async function GET(){
 const {db,businessId,member}=await requireMerchant();
 if(member.role!=='owner')return Response.json({error:'Only the owner can manage receiving accounts.'},{status:403});
 const {data,error}=await db.from('receiving_accounts').select('bank_name,account_name,account_number,enabled').eq('business_id',businessId).maybeSingle();
 return Response.json(error?{error:'Unable to load receiving account. Apply the latest database migration.'}:{account:data},{status:error?503:200,headers:{'Cache-Control':'private, no-store'}});
}
