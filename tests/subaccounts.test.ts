import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSubaccounts, verificationStatus } from '../src/lib/admin/subaccounts';
const account = { business_id: 'merchant-1', subaccount_code: 'ACCT_one', account_number: '0123456789' };
const provider = { subaccount_code: 'ACCT_one', account_number: '0123456789', domain: 'live', is_verified: false, active: true };

test('verification requires explicit provider status and matching account identity/environment', () => {
  assert.equal(verificationStatus(provider, account, 'live').status, 'pending');
  assert.equal(verificationStatus({ ...provider, is_verified: true }, account, 'live').status, 'verified');
  for (const value of [null, {}, { ...provider, is_verified: undefined }, { ...provider, is_verified: 'true' }, { ...provider, domain: 'test' }, { ...provider, account_number: '9999999999' }, { ...provider, subaccount_code: 'ACCT_other' }]) {
    assert.deepEqual(verificationStatus(value, account, 'live'), { status: 'unknown', active: null });
  }
  assert.deepEqual(verificationStatus({ ...provider, is_verified: true, active: false }, account, 'live'), { status: 'verified', active: false });
});

test('checks isolate failures, mask bank details, preserve merchants and bound provider concurrency', async () => {
  const accounts = Array.from({ length: 12 }, (_, i) => ({ ...account, business_id: `merchant-${i}`, subaccount_code: `ACCT_${i}` }));
  let running = 0, maximum = 0;
  const result = await checkSubaccounts(accounts, new Map([['merchant-0', 'Ada’s store']]), 'live', async code => {
    running++; maximum = Math.max(maximum, running);
    await new Promise(resolve => setTimeout(resolve, 1));
    running--;
    if (code === 'ACCT_1') throw new Error('provider unavailable');
    return { ...provider, subaccount_code: code };
  });
  assert.ok(maximum <= 5);
  assert.equal(result.length, 12);
  assert.equal(result[0].businessName, 'Ada’s store');
  assert.equal(result[0].status, 'pending');
  assert.equal(result[1].status, 'unknown');
  assert.equal(result[0].accountEnding, '6789');
  assert.ok(!JSON.stringify(result).includes(account.account_number));
  assert.ok(result.every(row => !Number.isNaN(Date.parse(row.checkedAt))));
});
