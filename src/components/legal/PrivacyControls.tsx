'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { ANALYTICS_CONSENT_KEY, parseAnalyticsChoice, publicAnalyticsUrl } from '@/lib/legal';

const CHANGE = 'kanti-privacy-change';
let blockedInMemory = false;
function read() { if (blockedInMemory) return null; try { return localStorage.getItem(ANALYTICS_CONSENT_KEY); } catch { return null; } }
function subscribe(listener: () => void) {
  window.addEventListener('storage', listener); window.addEventListener(CHANGE, listener);
  return () => { window.removeEventListener('storage', listener); window.removeEventListener(CHANGE, listener); };
}
export function PrivacySettingsButton() {
  return <button type="button" className="text-primary underline underline-offset-4 min-h-11" onClick={() => window.dispatchEvent(new Event('kanti-open-privacy'))}>Privacy choices</button>;
}
export default function PrivacyControls() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    const open = () => setRequested(true);
    window.addEventListener('kanti-open-privacy', open);
    return () => window.removeEventListener('kanti-open-privacy', open);
  }, []);
  const pathname = usePathname();
  const choice = parseAnalyticsChoice(raw);
  const [error, setError] = useState('');
  const publicPage = ['/', '/privacy', '/terms'].includes(pathname);
  const show = requested || (!choice && publicPage);
  function save(allowed: boolean) {
    try {
      const saved = JSON.stringify({ version: 1, allowed, savedAt: Date.now() });
      localStorage.setItem(ANALYTICS_CONSENT_KEY, saved);
      if (localStorage.getItem(ANALYTICS_CONSENT_KEY) !== saved) throw new Error('Choice was not persisted.');
      blockedInMemory = false; setRequested(false); setError(''); window.dispatchEvent(new Event(CHANGE));
      // Reload removes a previously loaded analytics script when consent changes.
      window.location.reload();
    } catch {
      blockedInMemory = true;
      // A failed withdrawal must not leave an earlier opt-in behind. Removing
      // an item can still succeed when writing fails because storage is full.
      let removed = false;
      try {
        localStorage.removeItem(ANALYTICS_CONSENT_KEY);
        removed = localStorage.getItem(ANALYTICS_CONSENT_KEY) === null;
      } catch { /* Storage may be completely unavailable; keep this tab blocked. */ }
      setRequested(true);
      window.dispatchEvent(new Event(CHANGE));
      setError('Your browser could not save this choice. Optional analytics is off in this tab. Enable browser storage and choose again.' +
        (removed ? '' : ' Clear this site’s stored data before reloading to remove any previous analytics permission.'));
    }
  }
  return <>
    {choice?.allowed && publicPage && <Analytics beforeSend={event => {
      if (event.type !== 'pageview' || !parseAnalyticsChoice(read())?.allowed) return null;
      if (!['/', '/terms', '/privacy'].includes(window.location.pathname)) return null;
      const url = publicAnalyticsUrl(event.url);
      return url ? { ...event, url } : null;
    }} />}
    {show && <section aria-labelledby="privacy-choice-title" className="fixed bottom-4 left-4 right-4 z-[70] mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-5 shadow-xl sm:p-6">
      <h2 id="privacy-choice-title" className="font-semibold text-lg">Your privacy, your choice</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">Essential storage keeps sign-in and your preferences working. With your permission, Vercel Analytics helps us understand visits to our public pages. Optional analytics is off until you allow it. You can change your choice at any time. <Link href="/privacy" className="text-primary underline">Read our privacy notice</Link>.</p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"><button type="button" onClick={() => save(false)} className="min-h-12 rounded-xl border border-primary px-4 py-3 text-primary font-semibold">Essential only</button><button type="button" onClick={() => save(true)} className="min-h-12 rounded-xl border border-primary px-4 py-3 text-primary font-semibold">Allow optional analytics</button></div>
    </section>}
  </>;
}
