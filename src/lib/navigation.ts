export function merchantUrl(view: string, params: Record<string, string | number> = {}) {
  return `/merchant?${new URLSearchParams({
    view,
    ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])),
  })}`;
}

// A direct entry needs a fallback; ordinary back navigation uses browser history.
export function backDestination(view: string, orderId?: string) {
  switch (view) {
    case 'order-detail':
    case 'customer-detail':
    case 'new-order-customer':
      return merchantUrl(view === 'customer-detail' ? 'customers' : 'orders');
    case 'new-order-items':
      return merchantUrl('new-order-customer');
    case 'new-order-fulfilment':
      return merchantUrl('new-order-items');
    case 'order-request-payment':
    case 'order-arrange-delivery':
    case 'receipt':
      return orderId ? merchantUrl('order-detail', { id: orderId }) : merchantUrl('orders');
    default:
      return merchantUrl('more');
  }
}
