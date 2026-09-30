import { z } from 'zod';
import { requirePlatformAdmin } from '@/lib/admin/auth';
import { checkSubaccounts } from '@/lib/admin/subaccounts';
import { paymentAdmin, paymentConfigured, paymentMode, paystack, enforcePaymentLimit, json, readBody, sameOrigin } from '@/lib/paystack/server';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Invalid origin.' }, 403);
  const { db, user } = await requirePlatformAdmin();
  let cursor: string | null;
  try {
    ({ cursor } = z.object({ cursor: z.string().uuid().nullable() }).strict().parse(JSON.parse(await readBody(request))));
  } catch { return json({ error: 'Invalid account cursor.' }, 400); }
  if (!paymentConfigured()) return json({ error: 'Payment provider checks are not configured for this environment.' }, 503);
  try { await enforcePaymentLimit(`admin-subaccounts:${user.id}`, 60); }
  catch { return json({ error: 'Checks are temporarily limited. Wait a minute, then refresh.' }, 429); }
  try {
    const service = paymentAdmin();
    const mode = paymentMode();
    let query = service.from('paystack_accounts').select('business_id,subaccount_code,account_number')
      .eq('mode', mode).order('business_id').limit(11);
    if (cursor) query = query.gt('business_id', cursor);
    const { data, error } = await query;
    if (error || !data) throw new Error('Account lookup failed.');
    const accounts = data.slice(0, 10);
    const names = new Map<string, string>();
    if (accounts.length) {
      const businesses = await service.from('businesses').select('id,name').in('id', accounts.map(account => account.business_id));
      if (businesses.error) throw new Error('Business lookup failed.');
      businesses.data?.forEach(business => names.set(business.id, business.name));
    }
    const rows = await checkSubaccounts(accounts, names, mode,
      code => paystack<unknown>(`/subaccount/${encodeURIComponent(code)}`));
    // Access may have been revoked while the provider calls were running.
    const gate = await db.rpc('platform_admin_status');
    if (gate.error || !gate.data?.allowed || !gate.data.mfa) return json({ error: 'Admin access expired. Sign in again.' }, 403);
    return json({ rows, mode, nextCursor: data.length > 10 ? accounts[accounts.length - 1].business_id : null });
  } catch { return json({ error: 'Could not load settlement accounts. Refresh to try again.' }, 503); }
}
