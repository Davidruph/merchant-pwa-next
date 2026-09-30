'use client';
import { useEffect, useRef, useState } from 'react';
import type { SubaccountBatch, SubaccountRecord } from '@/lib/admin/subaccounts';

export default function SubaccountVerification({ mode }: { mode: 'test' | 'live' }) {
  const [rows, setRows] = useState<SubaccountRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [showVerified, setShowVerified] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const checkpoint = useRef<string | null>(null);
  async function refresh(resume = false) {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    if (!resume) { setRows([]); checkpoint.current = null; }
    setBusy(true); setComplete(false); setError('');
    let cursor: string | null = checkpoint.current;
    try {
      do {
        const response = await fetch('/api/admin/subaccounts', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cursor }), signal: current.signal,
        });
        if (response.redirected) throw new Error('Your admin session expired. Sign in again.');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Checks failed. Refresh to try again.');
        const batch = data as SubaccountBatch;
        if (batch.mode !== mode || !Array.isArray(batch.rows)) throw new Error('The payment environment changed. Reload this page.');
        if (current.signal.aborted) return;
        setRows(previous => [...previous, ...batch.rows]);
        cursor = batch.nextCursor;
        checkpoint.current = cursor;
      } while (cursor);
      setComplete(true);
    } catch (failure) {
      if (!current.signal.aborted) setError(failure instanceof Error ? failure.message : 'Checks failed. Refresh to try again.');
    } finally { if (!current.signal.aborted) setBusy(false); }
  }
  const pending = rows.filter(row => row.status === 'pending').length;
  const unknown = rows.filter(row => row.status === 'unknown').length;
  const verified = rows.filter(row => row.status === 'verified').length;
  const term = query.trim().toLowerCase();
  const visible = rows.filter(row => (showVerified || row.status !== 'verified') &&
    `${row.businessName} ${row.businessId} ${row.code}`.toLowerCase().includes(term));
  const statusOrder = { pending: 0, unknown: 1, verified: 2 };
  visible.sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || a.businessName.localeCompare(b.businessName));
  return <section className="space-y-5">
    <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
      <p className="font-semibold">{mode === 'live' ? 'Live settlement accounts' : 'Test accounts — no live payout status'}</p>
      <p className="text-sm text-ink-secondary">Checks cover the current {mode} settlement account saved for each merchant. Older accounts replaced in Kanti are not included. Review those directly in the payment provider dashboard.</p>
      <div className="flex flex-wrap gap-4 items-center">
        <button type="button" onClick={() => refresh()} disabled={busy} className="rounded-xl bg-primary px-5 py-3 text-white disabled:opacity-50">{busy ? 'Checking accounts…' : rows.length || complete ? 'Refresh verification status' : 'Check verification status'}</button>
        {error && rows.length > 0 && <button type="button" onClick={() => refresh(true)} className="rounded-xl border border-border px-5 py-3">Continue check</button>}
        <a href="https://dashboard.paystack.com/#/subaccounts" target="_blank" rel="noopener noreferrer" className="text-primary underline">Open provider subaccounts ↗</a>
      </div>
      <p role="status" className="text-sm">{complete ? `All ${rows.length} accounts checked.` : busy ? `${rows.length} accounts checked so far. Results are incomplete until the check finishes.` : error ? `Check incomplete: ${rows.length} accounts checked.` : 'Run a check to load current verification status.'}</p>
      {error && <p role="alert" className="text-error text-sm">{error}</p>}
    </div>
    {(rows.length > 0 || complete) && <>
      <div className="grid grid-cols-3 gap-3">{[['Pending verification', pending], ['Unable to confirm', unknown], ['Verified', verified]].map(([label, count]) => <div key={label} className="rounded-xl border border-border p-4"><p className="text-sm">{label}</p><p className="text-2xl font-semibold">{count}</p></div>)}</div>
      {unknown > 0 && <p className="text-sm">Some checks failed or returned unexpected account details. Their verification status is unknown; refresh or check them in the payment provider dashboard.</p>}
      <div className="flex flex-wrap gap-4 items-end"><label className="flex-1"><span className="block text-sm mb-2">Search merchant or subaccount code</span><input value={query} onChange={event => setQuery(event.target.value)} className="w-full rounded-xl border border-border bg-surface p-3" /></label><label className="flex gap-2 py-3 text-sm"><input type="checkbox" checked={showVerified} onChange={event => setShowVerified(event.target.checked)} />Show verified accounts</label></div>
      {visible.map(row => <article key={row.code} className="rounded-2xl border border-border bg-surface p-5 space-y-2">
        <div className="flex flex-wrap justify-between gap-3"><h2 className="font-semibold text-lg">{row.businessName}</h2><span className="text-sm">{row.status === 'pending' ? 'Pending verification' : row.status === 'verified' ? 'Verified' : 'Unable to confirm'}</span></div>
        <p className="text-sm break-all">Subaccount: {row.code} · Bank account ending {row.accountEnding}</p>
        {row.active === false && <p className="text-sm text-error">This subaccount is inactive. Review it in the payment provider dashboard.</p>}
        <p className="text-xs text-ink-secondary">Checked {new Date(row.checkedAt).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })} · Africa/Lagos</p>
        <p className="text-xs break-all">Business ID: {row.businessId}</p>
      </article>)}
      {!visible.length && <p className="rounded-xl border border-border p-5">{term ? 'No checked accounts match your search.' : complete && unknown === 0 && pending === 0 ? 'No pending verification among the accounts checked.' : 'No accounts to display in the current results.'}</p>}
    </>}
  </section>;
}
