import { z } from 'zod';
export const emailSchema = z.string().trim().email('Enter a valid email address.').max(254).transform(v => v.toLowerCase());
export const otpSchema = z.string().trim().regex(/^\d{6,10}$/, 'Enter the code from your email.');
const name = z.string().trim().min(2, 'Enter at least 2 characters.').max(120);
const phone = z.string().transform(v=>v.replace(/[\u200e\u200f\u202a-\u202e]/g,'').replace(/\u00a0/g,' ').trim()).pipe(z.string().regex(/^\+?[0-9 ()-]{7,25}$/, 'Enter a valid phone number.'));
export const businessSchema = z.object({ name, phone, sells: z.string().trim().min(2, 'Tell us what you sell.').max(240) });
export const draftSchema = z.object({ name: z.string().max(120), phone: z.string().max(25), sells: z.string().max(240) });
export const customerSchema = z.object({ name, phone });
export const debtSchema = z.object({request_id:z.string().uuid(),customer_id:z.string().uuid().optional(),customer:customerSchema.optional(),description:z.string().trim().min(2).max(240),amount_kobo:z.number().int().min(1).max(2_000_000_000),due_on:z.union([z.string().date(),z.literal('')])}).refine(v=>Boolean(v.customer_id||v.customer),{message:'Choose a customer.',path:['customer']});
export const moneySchema = z.number().int().min(0).max(2_000_000_000);
export const imagePathSchema = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/);
export const itemSchema = z.object({ id:z.string().uuid().optional(), description: z.string().trim().max(240).default(''), image_path: imagePathSchema.optional(), quantity: z.number().int().min(1).max(10000), unit_price_kobo: moneySchema }).refine(v=>Boolean(v.description || v.image_path), {message:'Add an item name or image.',path:['description']});
const orderBaseSchema = z.object({
  customer_id: z.string().uuid().optional(), customer: customerSchema.optional(),
  items: z.array(itemSchema).min(1).max(100), fulfilment: z.enum(['delivery', 'pickup']),
  address: z.string().trim().max(500).default(''), delivery_fee_kobo: moneySchema,
}).superRefine((v, ctx) => {
  if (!v.customer_id && !v.customer) ctx.addIssue({ code: 'custom', path: ['customer'], message: 'Choose a customer.' });
  if (v.fulfilment === 'delivery' && !v.address) ctx.addIssue({ code: 'custom', path: ['address'], message: 'Enter a delivery address.' });
  if (v.fulfilment === 'pickup' && v.delivery_fee_kobo !== 0) ctx.addIssue({ code: 'custom', path: ['delivery_fee_kobo'], message: 'Pickup has no delivery fee.' });
  if (v.items.reduce((s, i) => s + i.quantity * i.unit_price_kobo, v.delivery_fee_kobo) > 2_000_000_000) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Order total is too large.' });
});
export const statusSchema = z.object({ id: z.string().uuid(), status: z.enum(['ready', 'out_for_delivery', 'delivered', 'cancelled']), rider: z.string().trim().max(120).default(''), rider_phone: z.string().trim().max(25).default('') });
export const expenseSchema = z.object({ request_id: z.string().uuid(), description: z.string().trim().min(2).max(240), amount_kobo: moneySchema.refine(v => v > 0, 'Enter an amount greater than zero.'), category: z.string().trim().min(1).max(80), spent_on: z.string().date() });
export const preferencesSchema = z.object({ notifications: z.boolean(), payment_alerts: z.boolean(), order_updates: z.boolean(), timezone: z.enum(['Africa/Lagos', 'UTC']) });
export const invitationSchema = z.object({ name, email: emailSchema, role: z.enum(['admin', 'staff', 'rider']) });
export function toKobo(value: string) {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value.trim())) throw new Error('Enter an amount with at most two decimal places.');
  const [whole, fraction = ''] = value.trim().split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export const PAGE_SIZE = 20;
export function pageNumber(value: unknown) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= 100000 ? number : 1;
}

export const orderSchema = orderBaseSchema.safeExtend({request_id:z.string().uuid()});
export const editOrderSchema = orderBaseSchema.safeExtend({ id:z.string().uuid(), customer_id:z.string().uuid(), expected_revision:z.number().int().positive() });
