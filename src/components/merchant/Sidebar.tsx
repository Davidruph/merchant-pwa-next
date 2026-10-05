'use client';
import Link from './WorkspaceLink';
import { merchantUrl } from '@/lib/navigation';
export default function Sidebar({ view, business, manager, onNewOrder }: { view: string; business: string; manager: boolean; onNewOrder: () => void }) {
  const links = [['home', 'Home', '⌂'], ['orders', 'Orders', '▤'], ['customers', 'Customers', '♧'], ['debts','Money owed','₦'], ['expenses', 'Expenses', '↗'], ...(manager ? [['analytics', 'Analytics', '▥'], ['fulfilment', 'Fulfilment', '↗']] : []), ['more', 'More & settings', '⋯']];
  return <aside className="hidden lg:flex sticky top-0 h-screen w-60 shrink-0 flex-col border-r border-border bg-surface px-5 py-8">
    <Link href="/dashboard" className="brand px-2"><span className="brand-symbol">k</span>Kanti.</Link>
    <p className="mt-10 px-3 text-xs uppercase tracking-wider text-ink-secondary">Your workspace</p>
    <p className="px-3 mt-2 mb-7 font-semibold break-words">{business}</p>
    <button onClick={onNewOrder} className="mb-6 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover">+ Create an order</button>
    <nav aria-label="Workspace navigation" className="space-y-2">{links.map(([target, label, icon]) => {
      const active = (target==='debts'&&['new-debt','customer-debts'].includes(view)) || view === target || (target === 'orders' && (view.startsWith('order-') || view.startsWith('new-order-') || view === 'receipt')) || (target === 'customers' && view.startsWith('customer-')) || (target === 'more' && (view.startsWith('settings-') || ['guide', 'payments', 'notifications'].includes(view)));
      return <Link key={target} prefetch={true} href={merchantUrl(target)} aria-current={active ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${active ? 'bg-primary-soft text-primary' : 'text-ink-secondary hover:bg-canvas'}`}><span aria-hidden="true" className="w-6 text-center text-xl">{icon}</span>{label}</Link>;
    })}</nav><p className="mt-auto px-3 pt-8 text-xs leading-relaxed text-ink-secondary">A little more organised.<br/>A lot more possible.</p>
  </aside>;
}
