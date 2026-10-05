const paths: Record<string, string> = {
 fulfilment:'/fulfilment', debts:'/money-owed','new-debt':'/money-owed/new',guide:'/guide', home:'/dashboard', orders:'/orders', customers:'/customers', more:'/more', expenses:'/expenses', analytics:'/analytics', payments:'/payments', notifications:'/activity',
 'new-order-customer':'/orders/new', 'new-order-items':'/orders/new/items', 'new-order-fulfilment':'/orders/new/delivery',
 'settings-business':'/settings/business', 'settings-team':'/settings/team', 'settings-privacy':'/settings/privacy', 'settings-app':'/settings/app',
};
const orderSuffix: Record<string,string> = {'order-detail':'','order-edit':'/edit','order-request-payment':'/payment','order-arrange-delivery':'/delivery',receipt:'/receipt'};
export function merchantUrl(view: string, params: Record<string, string | number> = {}) {
 let path = paths[view] ?? '/dashboard';
 if (Object.hasOwn(orderSuffix,view)) path = params.id ? `/orders/${encodeURIComponent(params.id)}${orderSuffix[view]}` : '/orders';
 if (view === 'customer-debts') path = params.id ? `/money-owed/${encodeURIComponent(params.id)}` : '/money-owed';
 if (view === 'customer-detail') path = params.id ? `/customers/${encodeURIComponent(params.id)}` : '/customers';
 const query = new URLSearchParams();
 for (const key of ['q','status','page','days','mode','customer']) {
  const value = params[key];
  if (value !== undefined && value !== '' && !(key === 'page' && Number(value) === 1) && !(key === 'status' && value === 'all')) query.set(key,String(value));
 }
 return `${path}${query.size ? `?${query}` : ''}`;
}
export function workspaceRoute(segments: string[]): {view:string;id?:string} | null {
 const path = `/${segments.join('/')}`;
 const entry = Object.entries(paths).find(([,value]) => value === path);
 if (entry) return {view:entry[0]};
 if (segments[0] === 'orders' && segments[1] !== 'new' && segments.length >= 2 && segments.length <= 3) {
  const suffix = segments[2] ? `/${segments[2]}` : '';
  const match = Object.entries(orderSuffix).find(([,value])=>value === suffix);
  if (match) return {view:match[0],id:segments[1]};
 }
 if (segments[0] === 'money-owed' && segments.length === 2) return {view:'customer-debts',id:segments[1]};
 if (segments[0] === 'customers' && segments.length === 2) return {view:'customer-detail',id:segments[1]};
 return null;
}
export function backDestination(view: string, orderId?: string) {
 if (['order-detail','new-order-customer'].includes(view)) return '/orders';
 if (['new-debt','customer-debts'].includes(view)) return '/money-owed';
 if (view === 'debts') return '/dashboard';
 if (view === 'customer-detail') return '/customers';
 if (view === 'new-order-items') return '/orders/new';
 if (view === 'new-order-fulfilment') return '/orders/new/items';
 if (['order-edit','order-request-payment','order-arrange-delivery','receipt'].includes(view)) return merchantUrl('order-detail',orderId ? {id:orderId}:{});
 return '/more';
}
