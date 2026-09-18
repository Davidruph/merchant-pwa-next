export function merchantUrl(
  view: string,
  params: Record<string, string | number> = {}
) {
  return `/merchant?${new URLSearchParams({
    view,
    ...Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, String(value)])
    )
  })}`;
}

export function recordVisit(
  history: string[],
  url: string,
  traversal: boolean
) {
  if (traversal) {
    const index = history.lastIndexOf(url);
    return index >= 0 ? history.slice(0, index + 1) : [url];
  }
  return history.at(-1) === url ? history : [...history, url].slice(-50);
}

// A direct entry needs a fallback; ordinary back navigation uses browser history.
export function backDestination(view: string, orderId?: string) {
  switch (view) {
    case "order-detail":
    case "customer-detail":
    case "new-order-customer":
      return merchantUrl(view === "customer-detail" ? "customers" : "orders");
    case "new-order-items":
      return merchantUrl("new-order-customer");
    case "new-order-fulfilment":
      return merchantUrl("new-order-items");
    case "order-request-payment":
    case "order-arrange-delivery":
    case "receipt":
      return orderId
        ? merchantUrl("order-detail", { id: orderId })
        : merchantUrl("orders");
    default:
      return merchantUrl("more");
  }
}
