'use client';
import Link from './WorkspaceLink';
import { merchantUrl } from '@/lib/navigation';
import { Icon } from '@/components/ui/icons';
export default function Sidebar({ view, business, manager, onNewOrder }: { view: string; business: string; manager: boolean; onNewOrder: () => void }) {
  const links = [['home', 'Home', Icon.HomeLine], ['orders', 'Orders', Icon.Box], ['customers', 'Customers', Icon.People], ['debts','Money owed',Icon.Wallet], ['expenses', 'Expenses', Icon.Receipt], ...(manager ? [['analytics', 'Analytics', Icon.Chart], ['fulfilment', 'Fulfilment', Icon.Van]] as const : []), ['more', 'More & settings', Icon.Dots]] as const;
  return <aside className="hidden lg:flex sticky top-0 h-screen w-64 shrink-0 flex-col border-r border-border bg-surface px-4 py-7">
    <Link href="/dashboard" className="brand px-2"><span className="brand-symbol">k</span>Kanti.</Link>
    <div className="mt-8 flex items-center gap-3 rounded-2xl border border-border bg-canvas p-3">
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-sm font-semibold text-primary">{business.trim().charAt(0).toUpperCase()}</span>
      <div className="min-w-0"><p className="text-xs text-ink-secondary">Your workspace</p><p className="truncate text-sm font-semibold">{business}</p></div>
    </div>
    <button onClick={onNewOrder} className="mt-4 mb-6 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-button hover:bg-primary-hover"><Icon.Plus/>Create an order</button>
    <nav aria-label="Workspace navigation" className="space-y-1">{links.map(([target, label, Glyph]) => {
      const active = (target==='debts'&&['new-debt','customer-debts'].includes(view)) || view === target || (target === 'orders' && (view.startsWith('order-') || view.startsWith('new-order-') || view === 'receipt')) || (target === 'customers' && view.startsWith('customer-')) || (target === 'more' && (view.startsWith('settings-') || ['guide', 'payments', 'notifications'].includes(view)));
      return <Link key={target} prefetch={true} href={merchantUrl(target)} aria-current={active ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active ? 'bg-primary-soft text-primary' : 'text-ink-secondary hover:bg-canvas hover:text-ink'}`}><Glyph/>{label}</Link>;
    })}</nav>
  </aside>;
}
