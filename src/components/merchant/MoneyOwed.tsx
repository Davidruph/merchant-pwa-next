'use client';
import type {MerchantData} from '@/lib/domain/types';
import {balanceDue} from '@/lib/domain/balances';
import {merchantUrl} from '@/lib/navigation';
import Link from './WorkspaceLink';
import {Card,fmt} from './ui';
import {Search} from './lists';
import {EmptyState} from '@/components/ui/feedback';
import {Icon} from '@/components/ui/icons';

export function DebtQuickActions({manager}:{manager:boolean}) {
 const actions=[...(manager?[['Add a debt','new-debt',Icon.Book],['Record a payment','debts',Icon.Cash]] as const:[]),['Money owed','debts',Icon.Wallet]] as const;
 const tile='flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3 text-sm font-semibold text-ink shadow-card hover:border-primary/40';
 return <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 md:grid-cols-4"><Link className="flex min-h-14 items-center gap-3 rounded-2xl bg-primary px-3 py-3 text-sm font-semibold text-white shadow-button hover:bg-primary-hover" href={merchantUrl('new-order-customer')}><span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/15"><Icon.Plus/></span>New order</Link>{actions.map(([label,view,Glyph])=><Link key={label} className={tile} href={merchantUrl(view,label==='Record a payment'?{mode:'record'}:{})}><span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Glyph/></span>{label}</Link>)}</nav>;
}
export function MoneyOwed({data}:{data:MerchantData}) {
 const summary=data.debtSummary;
 return <div className="space-y-4">
  {summary&&<Card><p className="text-sm text-ink-secondary">Total money owed · all customers</p><p className="text-3xl font-bold mt-1">{fmt(summary.outstanding)}</p><p className="text-sm mt-2">{summary.customers} customers · {fmt(summary.overdue)} overdue</p></Card>}
  {data.role!=='staff'&&<Link className="block rounded-xl bg-primary text-white p-3 text-center font-semibold" href={merchantUrl('new-debt')}>Add a debt</Link>}
  <p className="text-sm text-ink-secondary">Choose a customer to see what they owe and record a payment.</p>
  <nav aria-label="Debt filters" className="flex gap-3 text-sm">{[['all','Everyone owing'],['overdue','Overdue']].map(([status,label])=><Link key={status} aria-current={data.status===status?'page':undefined} className={`px-3 py-3 rounded-xl border ${data.status===status?'bg-primary-soft text-primary border-primary':'border-border'}`} href={merchantUrl('debts',{status,q:data.query})}>{label}</Link>)}</nav>
  <Search data={data} placeholder="Customer name or phone"/>
  {data.customers.length?data.customers.map(c=><Link key={c.id} href={merchantUrl('customer-debts',{id:c.id})} className="block"><Card><div className="flex justify-between gap-3"><div><p className="font-semibold">{c.name}</p><p className="text-xs text-ink-secondary mt-1">{c.phone}</p></div><div className="text-right"><p className="font-bold">{fmt(c.outstanding??0)}</p><p className="text-xs text-ink-secondary">still owed</p></div></div>{(c.overdue??0)>0&&<p className="text-sm text-warning mt-2">{fmt(c.overdue??0)} overdue</p>}<p className="text-sm text-primary mt-3">View debts &amp; payments →</p></Card></Link>):<EmptyState title={data.query||data.status==='overdue'?'No matching debts':'Nobody owes you money here yet'} description={data.query?'Try another name or phone number.':data.status==='overdue'?'No customer balances have passed their due date.':'Unpaid sales appear automatically. Add a debt to bring in money owed from before Kanti.'}/>}
 </div>;
}
export function CustomerDebts({data}:{data:MerchantData}) {
 const customer=data.customer!;
 return <div className="space-y-4"><Card><p className="text-sm text-ink-secondary">{customer.name} owes</p><p className="text-3xl font-bold mt-1">{fmt(customer.outstanding??0)}</p>{(customer.overdue??0)>0&&<p className="text-sm text-warning mt-2">{fmt(customer.overdue??0)} overdue</p>}</Card>
  {data.role!=='staff'&&<Link className="inline-block text-primary font-semibold py-2" href={merchantUrl('new-debt',{customer:customer.id})}>Add another debt</Link>}
  <p className="text-sm text-ink-secondary">Choose the sale or debt this payment is for. Each payment reduces the customer’s balance.</p>
  {data.orders.length?data.orders.map(order=><Card key={order.id}><p className="font-semibold">{order.items[0]?.description||order.number}</p><p className="text-xs text-ink-secondary mt-1">{order.openingDebt?'Existing debt':order.number}{order.dueOn?` · Due ${order.dueOn}`:''}</p><p className="font-bold mt-3">{fmt(balanceDue(order))} still owed</p><div className="flex flex-wrap gap-3 mt-3">{data.role!=='staff'&&<Link className="rounded-xl bg-primary text-white px-4 py-3 font-semibold text-sm" href={merchantUrl('order-request-payment',{id:order.id,mode:'record'})}>Record a payment</Link>}<Link className="rounded-xl border border-border px-4 py-3 text-sm font-semibold text-primary" href={merchantUrl('order-detail',{id:order.id})}>View details</Link></div></Card>):<EmptyState title="All paid up" description="This customer has no outstanding balance."/>}
  <Link className="inline-block text-primary text-sm py-2" href={merchantUrl('customer-detail',{id:customer.id})}>Customer profile &amp; full history →</Link>
 </div>;
}
