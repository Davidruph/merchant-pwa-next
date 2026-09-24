export type VerificationStatus = 'pending' | 'verified' | 'unknown';
export interface SubaccountRecord {
  businessId: string;
  businessName: string;
  code: string;
  accountEnding: string;
  status: VerificationStatus;
  active: boolean | null;
  checkedAt: string;
}
export interface SubaccountBatch {
  rows: SubaccountRecord[];
  nextCursor: string | null;
  mode: 'test' | 'live';
}
export interface StoredSubaccount {
  business_id: string;
  subaccount_code: string;
  account_number: string;
}
// A missing field, wrong environment or mismatched account is never verification.
export function verificationStatus(value: unknown, account: StoredSubaccount, mode: string): {
  status: VerificationStatus; active: boolean | null;
} {
  if (!value || typeof value !== 'object') return { status: 'unknown', active: null };
  const data = value as Record<string, unknown>;
  if (data.subaccount_code !== account.subaccount_code || data.domain !== mode ||
      data.account_number !== account.account_number || typeof data.is_verified !== 'boolean') {
    return { status: 'unknown', active: null };
  }
  return { status: data.is_verified ? 'verified' : 'pending', active: typeof data.active === 'boolean' ? data.active : null };
}
export async function checkSubaccounts(
  accounts: StoredSubaccount[], names: Map<string, string>, mode: 'test' | 'live',
  fetchAccount: (code: string) => Promise<unknown>,
): Promise<SubaccountRecord[]> {
  const rows: SubaccountRecord[] = [];
  // Limit provider concurrency. The route also bounds each batch to ten accounts.
  for (let start = 0; start < accounts.length; start += 5) {
    rows.push(...await Promise.all(accounts.slice(start, start + 5).map(async account => {
      let observation: ReturnType<typeof verificationStatus> = { status: 'unknown', active: null };
      try { observation = verificationStatus(await fetchAccount(account.subaccount_code), account, mode); }
      catch { /* Keep provider failures visible as unknown. */ }
      return {
        businessId: account.business_id, businessName: names.get(account.business_id) ?? 'Business unavailable',
        code: account.subaccount_code, accountEnding: account.account_number.slice(-4),
        ...observation, checkedAt: new Date().toISOString(),
      };
    })));
  }
  return rows;
}
