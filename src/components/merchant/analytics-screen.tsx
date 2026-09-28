'use client';
import Link from './WorkspaceLink';
import type { BusinessAnalytics, MerchantData } from '@/lib/domain/types';
import { merchantUrl } from '@/lib/navigation';
import { Card, fmt, STATUS_LABEL } from './ui';
import { EmptyState, Message } from '@/components/ui/feedback';

function comparison(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 'No change from the previous period' : 'No activity in the previous period';
  const change = Math.round((current - previous) / previous * 100);
  return change === 0 ? 'Same as the previous period' : `${Math.abs(change)}% ${change > 0 ? 'higher' : 'lower'} than the previous period`;
}
function Metric({label,value,detail}: {label:string;value:string;detail:string}) {
  return <Card><p className="text-xs text-ink-secondary">{label}</p><p className="text-xl font-bold tabular mt-2 break-words">{value}</p><p className="text-xs text-ink-secondary mt-2 leading-relaxed">{detail}</p></Card>;
}
function OrderTrend({analytics}: {analytics:BusinessAnalytics}) {
  const max = Math.max(1,...analytics.trend.map(day => day.orders));
  return <Card>
    <h2 className="font-semibold">Orders by day</h2>
    <p className="text-xs text-ink-secondary mt-1">Hover or focus a bar for the daily count.</p>
    <div role="list" aria-label="Daily order counts" className="flex items-end gap-0.5 h-32 mt-5">
      {analytics.trend.map(day => <div key={day.date} role="listitem" tabIndex={0} aria-label={`${day.date}: ${day.orders} orders`} title={`${day.date}: ${day.orders} orders`} className={`flex-1 min-w-0 rounded-t-sm focus:outline-2 focus:outline-primary ${day.orders ? 'bg-primary' : 'bg-border'}`} style={{height:day.orders ? `${Math.max(3,day.orders/max*100)}%` : 2}}/>) }
    </div>
    <div className="flex justify-between text-xs text-ink-secondary mt-2"><span>{analytics.from}</span><span>{analytics.to}</span></div>
    <details className="mt-4 text-sm"><summary className="text-primary cursor-pointer">View daily figures</summary><div className="max-h-56 overflow-y-auto mt-3"><table className="w-full text-xs"><caption className="sr-only">Daily orders and non-cancelled order value</caption><thead><tr className="text-left"><th className="py-2">Date</th><th>Orders</th><th className="text-right">Order value</th></tr></thead><tbody>{analytics.trend.map(day=><tr key={day.date} className="border-t border-border"><td className="py-2">{day.date}</td><td>{day.orders}</td><td className="text-right tabular">{fmt(day.order_value)}</td></tr>)}</tbody></table></div></details>
  </Card>;
}
export default function AnalyticsScreen({data}: {data:MerchantData}) {
  const analytics=data.analytics;
  if (data.role==='staff') return <Message>Business analytics is available to owners and admins.</Message>;
  if (!analytics) return <EmptyState title="Analytics isn’t available yet" description="Please try opening this page again." href={merchantUrl('analytics')} action="Try again"/>;
  const {summary:s,previous:p}=analytics;
  const hasActivity=s.order_count>0||s.expenses>0||s.revenue>0||s.simulated_payments>0||s.new_customers>0;
  return <div className="space-y-5">
    <nav aria-label="Analytics period" className="grid grid-cols-3 gap-2">{[7,30,90].map(days=><Link key={days} href={merchantUrl('analytics',{days})} aria-current={analytics.days===days?'page':undefined} className={`text-center py-2.5 text-sm font-medium border rounded-xl ${analytics.days===days?'bg-primary text-white border-primary':'bg-surface border-border'}`}>{days} days</Link>)}</nav>
    <p className="text-xs text-ink-secondary">{analytics.from} – {analytics.to} · {analytics.timezone}. Includes today.</p>
    <Message>Revenue includes verified live Paystack payments and cash/direct transfers confirmed by your team. Test collections in this period: {fmt(s.simulated_payments)}.</Message>
    {!hasActivity && <EmptyState title="Your business story starts here" description="Create orders and record expenses to see patterns and compare periods." href={merchantUrl('new-order-customer')} action="Create an order"/>}
    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
      <Metric label="Revenue collected" value={fmt(s.revenue)} detail={comparison(s.revenue,p.revenue)}/>
      <Metric label="Recorded expenses" value={fmt(s.expenses)} detail={comparison(s.expenses,p.expenses)}/>
      <Metric label="Orders created" value={String(s.order_count)} detail={comparison(s.order_count,p.order_count)}/>
      <Metric label="Order value" value={fmt(s.order_value)} detail={`${comparison(s.order_value,p.order_value)}. Excludes cancellations.`}/>
      <Metric label="Average order value" value={fmt(s.average_order_value)} detail="Non-cancelled orders created in this period"/>
      <Metric label="Customers ordering" value={String(s.customers_ordering)} detail={`${s.new_customers} customer records added in this period`}/>
    </div>
    <Card><h2 className="font-semibold">Revenue minus recorded expenses</h2><p className={`text-2xl font-bold tabular mt-2 ${s.revenue-s.expenses<0?'text-danger':'text-primary'}`}>{fmt(s.revenue-s.expenses)}</p><p className="text-xs text-ink-secondary mt-2">This uses only recorded collections and expenses. It isn’t a profit calculation and does not include unrecorded costs or refunds.</p></Card>
    {s.order_count>0 && <OrderTrend analytics={analytics}/>}
    <Card><h2 className="font-semibold">Orders to follow up</h2><p className="text-sm text-ink-secondary mt-2">{fmt(s.uncollected_value)} has not been collected through a real payment for non-cancelled orders created in this period.</p><p className="text-xs text-ink-secondary mt-2">Partial payments reduce this balance. Includes test payments, since no money moved.</p><Link className="inline-block text-primary text-sm font-medium mt-3" href={merchantUrl('orders')}>Review orders →</Link></Card>
    <Card><h2 className="font-semibold">Order progress</h2><p className="text-xs text-ink-secondary mt-1">Current status of orders created in this period</p>{analytics.statuses.length?<div className="space-y-3 mt-4">{analytics.statuses.map(item=><div key={item.status}><div className="flex justify-between text-sm mb-1"><span>{STATUS_LABEL[item.status]}</span><span className="tabular">{item.count}</span></div><div className="h-1.5 bg-border rounded-full"><div className="h-full bg-primary rounded-full" style={{width:`${item.count/Math.max(1,s.order_count)*100}%`}}/></div></div>)}</div>:<p className="text-sm text-ink-secondary mt-3">No orders in this period.</p>}</Card>
    <Card><h2 className="font-semibold">Most-ordered products</h2><p className="text-xs text-ink-secondary mt-1">By quantity, excluding cancelled orders. Matching item names are grouped.</p>{analytics.products.length?<ol className="divide-y divide-border mt-3">{analytics.products.map((item,i)=><li key={item.name} className="flex gap-3 py-3"><span className="text-primary text-sm font-semibold">{i+1}</span><div className="flex-1 min-w-0"><p className="text-sm font-medium break-words">{item.name}</p><p className="text-xs text-ink-secondary mt-1">{item.quantity} units · {fmt(item.order_value)} ordered value</p></div></li>)}</ol>:<p className="text-sm text-ink-secondary mt-3">Products will appear after your first order.</p>}</Card>
    <Card><h2 className="font-semibold">Largest expense categories</h2>{analytics.categories.length?<div className="divide-y divide-border mt-3">{analytics.categories.map(item=><div key={item.name} className="flex justify-between gap-3 py-3 text-sm"><span>{item.name}</span><span className="font-semibold tabular">{fmt(item.amount)}</span></div>)}</div>:<p className="text-sm text-ink-secondary mt-3">Record expenses to see where money is going.</p>}<Link className="inline-block text-primary text-sm font-medium mt-3" href={merchantUrl('expenses')}>View expenses →</Link></Card>
  </div>;
}
