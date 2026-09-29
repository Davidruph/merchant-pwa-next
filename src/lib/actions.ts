'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { session, requireUser, requireMerchant } from './auth';
import { debtSchema, businessSchema, editOrderSchema, customerSchema, draftSchema, expenseSchema, invitationSchema, orderSchema, preferencesSchema, statusSchema } from './domain/schemas';
export type ActionResult = { ok: boolean; error?: string; fields?: Record<string,string>; id?: string };
function invalid(error: z.ZodError): ActionResult {
  return { ok: false, error: 'Please check the highlighted fields.', fields: Object.fromEntries(error.issues.map(i => [i.path.join('.'), i.message])) };
}
export async function saveDraft(input: unknown): Promise<ActionResult> {
  const { db } = await requireUser(); const result = draftSchema.safeParse(input);
  if (!result.success) return invalid(result.error);
  const { error } = await db.rpc('save_profile', { payload: result.data });
  return error ? { ok: false, error: 'Couldn’t save your progress. Please retry.' } : { ok: true };
}
export async function completeOnboarding(input: unknown): Promise<ActionResult> {
  const { db } = await requireUser(); const result = businessSchema.safeParse(input);
  if (!result.success) return invalid(result.error);
  const { error } = await db.rpc('complete_onboarding', { payload: result.data });
  if (error) return { ok: false, error: 'Couldn’t create your business. Please try again.' };
  revalidatePath('/', 'layout'); return { ok: true };
}
export async function acceptInvitation(id: string): Promise<ActionResult> {
  const { db } = await requireUser();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: 'Invalid invitation.' };
  const { data, error } = await db.rpc('accept_invitation', { iid: id });
  if (error) return { ok: false, error: 'This invitation is unavailable or has expired.' };
  (await cookies()).set('merchant-business',data,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/'});
  revalidatePath('/', 'layout'); return { ok: true };
}
const schemas = {
  openingDebt:debtSchema,
  feePolicy:z.object({policy:z.enum(['merchant','shared','customer'])}),
  receivingAccount:z.object({bank_name:z.string().trim().min(2).max(120),account_name:z.string().trim().min(2).max(120),account_number:z.string().regex(/^[0-9]{10}$/),enabled:z.boolean()}),
  credit:z.object({id:z.string().uuid(),expected_revision:z.number().int().positive(),due_on:z.union([z.string().date(),z.literal('')])}),
  manualPayment:z.object({request_id:z.string().uuid().optional(),amount_kobo:z.number().int().min(0).max(2_000_000_000).optional(),id:z.string().uuid(),method:z.enum(['bank_transfer','cash']),confirmed:z.literal(true),expected_total:z.number().int().nonnegative(),expected_revision:z.number().int().positive(),note:z.string().trim().max(200).optional()}),
  editOrder:editOrderSchema, memberName:z.object({name:z.string().trim().min(2).max(120)}), receipt:z.object({id:z.string().uuid()}),
  order: orderSchema, status: statusSchema, expense: expenseSchema, business: businessSchema,
  customer: customerSchema.extend({ id: z.string().uuid().optional() }), preferences: preferencesSchema,
  deleteBusiness: z.object({ confirmation: z.string().min(2).max(120) }),
  share: z.object({ id: z.string().uuid() }),
  invitation: invitationSchema, removeMember: z.object({ id: z.string().uuid() }), revokeInvitation: z.object({ id: z.string().uuid() }),
};
export async function mutate(kind: keyof typeof schemas, input: unknown): Promise<ActionResult> {
  const { db, businessId, member } = await requireMerchant();
  if (!Object.hasOwn(schemas, kind)) return { ok: false, error: 'Unknown action.' };
  const result = schemas[kind].safeParse(input);
  if (!result.success) return invalid(result.error);
  if (['business','invitation','revokeInvitation'].includes(kind) && member.role === 'staff') return { ok: false, error: 'Only the owner or an admin can do this.' };
  if ((kind === 'removeMember' || kind === 'deleteBusiness') && member.role !== 'owner') return { ok: false, error: 'Only the owner can remove members.' };
  if((kind==='receivingAccount'||kind==='feePolicy')&&member.role!=='owner')return {ok:false,error:'Only the owner can manage receiving accounts.'};
  if((kind==='manualPayment'||kind==='credit'||kind==='openingDebt')&&member.role==='staff')return {ok:false,error:'Only owners and admins can confirm receipt.'};
  const payload = result.data;
  let response;
  try {
    switch (kind) {
      case 'feePolicy': response=await db.rpc('save_fee_policy',{bid:businessId,policy:schemas.feePolicy.parse(payload).policy});break;
      case 'receivingAccount': response=await db.rpc('save_receiving_account',{bid:businessId,payload});break;
      case 'openingDebt': response=await db.rpc('create_opening_debt',{bid:businessId,payload});break;
      case 'credit': response=await db.rpc('set_order_credit',{bid:businessId,payload});break;
      case 'manualPayment': response=await db.rpc('confirm_manual_payment',{bid:businessId,payload});break;
      case 'editOrder': response=await db.rpc('edit_order',{bid:businessId,payload});break;
      case 'memberName': response=await db.rpc('save_member_name',{bid:businessId,display_name:schemas.memberName.parse(payload).name});break;
      case 'receipt': response=await db.rpc('record_receipt',{bid:businessId,oid:schemas.receipt.parse(payload).id});break;
      case 'deleteBusiness': response = await db.rpc('delete_business', { bid: businessId, confirmation: schemas.deleteBusiness.parse(payload).confirmation }); break;
      case 'share': response = await db.rpc('share_order', { bid: businessId, oid: schemas.share.parse(payload).id }); break;
      case 'order': response = await db.rpc('create_order', { bid: businessId, payload }); break;
      case 'status': response = await db.rpc('advance_order', { bid: businessId, payload }); break;
      case 'expense': response = await db.rpc('create_expense', { bid: businessId, payload }); break;
      case 'business': response = await db.rpc('save_business', { bid: businessId, payload }); break;
      case 'preferences': response = await db.rpc('save_profile', { payload, preferences: true }); break;
      case 'customer': { const p = schemas.customer.parse(payload); response = await db.rpc('save_customer', { bid: businessId, payload: p, cid: p.id ?? null }); break; }
      case 'invitation': response = await db.rpc('invite_member', { bid: businessId, payload }); break;
      case 'removeMember': response = await db.rpc('remove_member', { bid: businessId, uid: schemas.removeMember.parse(payload).id }); break;
      case 'revokeInvitation': response = await db.rpc('revoke_invitation', { bid: businessId, iid: schemas.revokeInvitation.parse(payload).id }); break;
    }
    if (response.error) return { ok: false, error: 'Couldn’t save this change. It may no longer be available, or your access has changed. Please refresh and try again.' };
    if (kind !== 'share') revalidatePath('/', 'layout');
    return { ok: true, id: typeof response.data === 'string' ? response.data : undefined };
  } catch { return { ok: false, error: 'Unable to connect. Please try again.' }; }
}
export async function signOut(): Promise<ActionResult> {
  const auth = await session();
  if (!auth) redirect('/login');
  const { db } = auth;
  const { error } = await db.auth.signOut();
  if (error) return { ok: false, error: 'Couldn’t sign out. Please try again.' };
  (await cookies()).delete('merchant-business');
  redirect('/login');
}

export async function switchBusiness(id:string):Promise<ActionResult> {
 const {db,user}=await requireUser();if(!z.string().uuid().safeParse(id).success)return {ok:false,error:'Invalid business.'};
 const {data,error}=await db.from('business_members').select('business_id').eq('user_id',user.id).eq('business_id',id).maybeSingle();
 if(error||!data)return {ok:false,error:'This business is unavailable.'};
 (await cookies()).set('merchant-business',id,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/'});
 revalidatePath('/','layout');return {ok:true};
}
