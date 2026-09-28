"use client";
import {fmt} from "./merchant/ui";
import OrderCredit from "./merchant/OrderCredit";
import FeeSettings from '@/components/payments/FeeSettings';
import ReceivingAccount from '@/components/payments/ReceivingAccount';
import BankSetup from "@/components/payments/BankSetup";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {navigationIntent,observeWorkspaceUrl,previousWorkspaceUrl,canReturnTo} from "@/lib/workspace-history";
import { backDestination } from "@/lib/navigation";
import Link from "./merchant/WorkspaceLink";
import type { MerchantData } from "@/lib/domain/types";
import { mutate, signOut, type ActionResult } from "@/lib/actions";
import { customerSchema, itemSchema } from "@/lib/domain/schemas";
import { BottomNav, TopBar, Card, Btn } from "./merchant/ui";
import {
  OrderDetailScreen,
  ArrangeDeliveryScreen,
  NewOrderCustomer,
  NewOrderItems,
  NewOrderFulfilment
} from "./merchant/order-screens";
import {
  HomeScreen,
  OrdersScreen,
  CustomersScreen,
  MoreScreen,
  Pagination,
  Search,
  OrderCards,
  merchantUrl
} from "./merchant/lists";
import {
  BusinessForm,
  CustomerForm,
  PreferencesForm,
  DeleteBusinessForm
} from "./merchant/forms";
import {
  ExpensesScreen,
  PaymentsScreen,
  PaymentScreen,
  TeamScreen,
  ActivityScreen
} from "./merchant/secondary-screens";
import AnalyticsScreen from "./merchant/analytics-screen";
import { EmptyState, Message } from "./ui/feedback";
import EditOrder from "./merchant/EditOrder";
import Receipt from "./merchant/Receipt";
import AuditList from "./merchant/AuditList";
import { InstallCard } from "./pwa/Install";
import FirstOrderGuide from "./merchant/FirstOrderGuide";
import Sidebar from "./merchant/Sidebar";
import { useOrderDraft, clearOrderDrafts } from "./merchant/useOrderDraft";
export default function MerchantApp({ data }: { data: MerchantData }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(()=>{const pop=()=>navigationIntent('pop');window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);},[]);
  useEffect(()=>observeWorkspaceUrl(`${pathname}${search?`?${search}`:''}`),[pathname,search]);
  useEffect(() => {
    window.scrollTo({top:0,behavior:'instant'});
    document.querySelector<HTMLElement>('[data-screen-heading]')?.focus({preventScroll:true});
  }, [pathname]);
  useEffect(() => {
    if (!["home", "orders", "customers", "more"].includes(data.view)) {
      router.prefetch(backDestination(data.view, data.order?.id));
    }
  }, [router, data.view, data.order?.id]);
  const [navigating, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result && !result.ok) {
      feedback.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      feedback.current?.focus();
    }
  }, [result]);
  const [draft, setDraft] = useOrderDraft(data.userId,data.business.id);
  const requestId = useRef<string | null>(draft.requestId ?? null);
  const [shareLink, setShareLink] = useState<{
    orderId: string;
    url: string;
  } | null>(null);
  const go = (view: string, id?: string, replace = false) => {
    setResult(null);
    const shouldReplace=replace || view.startsWith("new-order-") || ["order-edit","order-request-payment","order-arrange-delivery","receipt"].includes(view);
    navigationIntent(shouldReplace?"replace":"push");
    startTransition(() => router[shouldReplace ? "replace" : "push"](merchantUrl(view, id ? { id } : {}),{scroll:true}));
  };
  const back = () => {
    setResult(null);
    const destination=backDestination(data.view,data.order?.id);
    if(canReturnTo(previousWorkspaceUrl(),destination,data.view)){navigationIntent('pop');startTransition(()=>router.back());}
    else {navigationIntent('replace');startTransition(()=>router.replace(destination,{scroll:true}));}
  };
  const run = async (
    kind: Parameters<typeof mutate>[0],
    input: unknown,
    next?: string
  ) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setResult(null);
    try {
      const response = await mutate(kind, input);
      setResult(response);
      if (response.ok) {
        if (kind === "share" && response.id) {
          setShareLink({
            orderId: data.order!.id,
            url: `${window.location.origin}/o/${response.id}`
          });
        }
        if (kind === "order") {
          requestId.current = null;
          setDraft({ customer: null, items: [] });
          // Completed wizard steps should not become the order's back destination.

          go("order-detail", response.id, true);
        } else if (next) go(next, data.order?.id, true);
      }
    } catch {
      setResult({
        ok: false,
        error: "Unable to save. Check your connection and try again."
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const startOrder = () => {
    setDraft({ customer: null, items: [] });
    requestId.current = null;
    navigationIntent("push");
    startTransition(()=>router.push(merchantUrl("new-order-customer")));
  };
  const view = data.view;
  const isTab = ["home", "orders", "customers", "more"].includes(view);
  const order = data.order;
  const subTitles: Record<string, string> = {
    guide: "Your first order",
    "settings-business": "Business Settings",
    "settings-team": "Team Members",
    "settings-privacy": "Privacy & Security",
    "settings-app": "App Settings",
    expenses: "Expenses",
    analytics: "Analytics",
    payments: "Payments",
    notifications: "Activity",
    "order-request-payment": "Request Payment",
    "customer-detail": data.customer?.name ?? "Customer",
    receipt: "Business receipt"
  };
  function content() {
    if (view === "home") return <HomeScreen data={data} />;
    if (view === "orders") return <OrdersScreen data={data} />;
    if (view === "customers")
      return (
        <>
          <CustomersScreen data={data} />
          <div className="p-4">
            <Card>
              <h2 className="font-semibold mb-4">Add customer</h2>
              <CustomerForm />
            </Card>
          </div>
        </>
      );
    if (view === "more")
      return (
        <MoreScreen
          data={data}
          onSignOut={async () => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            try {
              clearOrderDrafts();
              const response = await signOut();
              if (response) setResult(response);
            } catch {
              setResult({
                ok: false,
                error: "Couldn’t sign out. Please try again."
              });
            } finally {
              lock.current = false;
              setBusy(false);
            }
          }}
        />
      );
    if (view === "new-order-customer")
      return (
        <>
          <div className="p-4 pt-8">
            <Search
              data={data}
              placeholder="Search all customers by name or phone"
            />
          </div>
          <NewOrderCustomer
            customers={data.customers}
            onBack={back}
            onNext={(c) => {
              const validation = customerSchema.safeParse(c);
              if (!validation.success) {
                setResult({
                  ok: false,
                  error: validation.error.issues[0].message
                });
                return;
              }
              setDraft({ ...draft, customer: c });
              go("new-order-items");
            }}
          />
        </>
      );
    if (view === "new-order-items" && draft.customer)
      return (
        <NewOrderItems
          initialItems={draft.items}
          onItemsChange={items=>setDraft({...draft,items})}
          customer={draft.customer}
          onBack={back}
          onNext={(items) => {
            const validation = itemSchema
              .array()
              .min(1)
              .max(100)
              .safeParse(
                items.map((i) => ({
                  image_path:i.imagePath,
                description: i.description,
                  quantity: i.quantity,
                  unit_price_kobo: i.unitPrice
                }))
              );
            if (!validation.success) {
              setResult({
                ok: false,
                error: validation.error.issues[0].message
              });
              return;
            }
            setDraft({ ...draft, items });
            go("new-order-fulfilment");
          }}
        />
      );
    if (view === "new-order-fulfilment" && draft.customer)
      return (
        <NewOrderFulfilment
          customer={draft.customer}
          items={draft.items}
          initialFulfilment={draft.fulfilment}
          onChange={fulfilment=>setDraft({...draft,fulfilment})}
          onBack={back}
          onConfirm={(method, address, fee) => {
            requestId.current ??= draft.requestId ?? crypto.randomUUID();
            setDraft({...draft, requestId:requestId.current});
            void run("order", {
              request_id: requestId.current,
              ...(draft.customer!.id === "new"
                ? {
                    customer: {
                      name: draft.customer!.name,
                      phone: draft.customer!.phone
                    }
                  }
                : { customer_id: draft.customer!.id }),
              items: draft.items.map((i) => ({
                image_path:i.imagePath,
                description: i.description,
                quantity: i.quantity,
                unit_price_kobo: i.unitPrice
              })),
              fulfilment: method,
              address: method === "pickup" ? "" : address,
              delivery_fee_kobo: fee
            });
          }}
        />
      );
    if (view.startsWith("new-order-"))
      return (
        <div className="p-4 pt-12">
          <EmptyState
            title="Let’s start your order"
            description="Choose a customer to continue."
            href={merchantUrl("new-order-customer")}
            action="Choose customer"
          />
        </div>
      );
    if (view === "order-edit" && order) return <EditOrder key={`${order.id}:${order.revision}`} data={data} onBack={back}/>;
    if (view === "order-detail" && order)
      return (
        <OrderDetailScreen
          order={order}
          onBack={back}
          onRequestPayment={() => go("order-request-payment", order.id)}
          onArrangeDelivery={() => go("order-arrange-delivery", order.id)}
          onAdvanceStatus={(o) =>
            void run("status", { id: o.id, status: o.status })
          }
        />
      );
    if (view === "order-arrange-delivery" && order)
      return (
        <ArrangeDeliveryScreen
          order={order}
          onBack={back}
          onConfirm={(rider, riderPhone) =>
            void run(
              "status",
              {
                id: order.id,
                status: "out_for_delivery",
                rider,
                rider_phone: riderPhone
              },
              "order-detail"
            )
          }
        />
      );
    return (
      <>
        <TopBar title={subTitles[view] ?? "Your business"} onBack={back} />
        <div className="px-4 py-4 space-y-4">
          {view === "guide" && <FirstOrderGuide role={data.role} onNewOrder={startOrder} />}
          {view === "expenses" && <ExpensesScreen data={data} />}
          {view === "payments" && <PaymentsScreen data={data} />}
          {view === "notifications" && <ActivityScreen data={data} />}
          {view === "order-request-payment" && (
            <PaymentScreen data={data} />
          )}
          {view === "settings-business" &&
            (data.role === "staff" ? (
              <Message>
                Only an owner or admin can change business settings.
              </Message>
            ) : (
              <><BusinessForm business={data.business} />
              {data.role==="owner"?<><ReceivingAccount/><FeeSettings/><BankSetup/></>:<Message>Only the business owner can manage the payment settlement account.</Message>}</>
            ))}
          {view === "analytics" && <AnalyticsScreen data={data} />}
          {view === "settings-team" && (
            <TeamScreen data={data} run={(...args) => void run(...args)} />
          )}
          {view === "settings-app" && (
            <PreferencesForm preferences={data.preferences} />
          )}
          {view === "settings-privacy" && (
            <>
              <Card>
                <h2 className="font-semibold">Your business data</h2>
                <p className="text-sm text-ink-secondary my-3">
                  Access is limited to authenticated members of your business.
                  Customer contact details and delivery addresses remain
                  private.
                </p>
                <Link prefetch={false}
                  className="text-primary text-sm font-semibold"
                  href="/merchant/export"
                >
                  Export customers (NDJSON)
                </Link>
              </Card>
              <Card>
                <h2 className="font-semibold">Account security</h2>
                <p className="text-sm text-ink-secondary mt-3">
                  Sign-in uses a one-time email code or Google. Never share a
                  sign-in code with anyone.
                </p>
              </Card>
              {data.role === "owner" && (
                <Card>
                  <DeleteBusinessForm name={data.business.name} />
                </Card>
              )}
            </>
          )}
          {view === "customer-detail" && data.customer && (
            <>
              <Card>
                <CustomerForm customer={data.customer} />
                <p className="mt-4 font-semibold">Outstanding: {fmt(data.customer.outstanding??0)}</p>
                <p className="text-sm text-warning">Overdue: {fmt(data.customer.overdue??0)}</p>
              </Card>
              <Btn
                full
                onClick={() => {
                  setDraft({ customer: data.customer, items: [] });
                  requestId.current = null;
                  navigationIntent("push");
                  startTransition(()=>router.push(merchantUrl("new-order-items")));
                }}
              >
                New order for this customer
              </Btn>
              <h2 className="font-semibold">Customer activity</h2><AuditList events={data.audit}/>
              <h2 className="font-semibold">Order history</h2>
              {data.orders.length ? (
                <OrderCards orders={data.orders} />
              ) : (
                <EmptyState
                  title="No orders yet"
                  description="Create this customer’s first order above."
                />
              )}
            </>
          )}
          {view === "receipt" && order && <Receipt key={`${order.id}:${order.revision}`} data={data}/>}
        </div>
      </>
    );
  }
  return (
    <div className="min-h-screen bg-canvas max-w-[1440px] mx-auto lg:flex">
      <Sidebar
        view={view}
        business={data.business.name}
        manager={data.role !== "staff"}
        onNewOrder={startOrder}
      />
      <main
        className={`merchant-main w-full min-w-0 max-w-4xl mx-auto min-h-screen relative pb-28 lg:pb-10 lg:flex-1 md:px-4 lg:px-6 ${isTab || ["analytics", "expenses", "payments", "notifications"].includes(view) ? "" : "merchant-detail"}`}
        aria-busy={busy || navigating}
      >
        {navigating && (
          <div
            role="status"
            className="pointer-events-none fixed top-0 left-0 right-0 mx-auto h-0.5 bg-primary/40 z-50 animate-pulse"
          >
            <span className="sr-only">Opening page…</span>
          </div>
        )}
        {busy && (
          <div
            role="status"
            className="sticky top-0 z-50 bg-primary-soft text-primary text-sm px-4 py-2"
          >
            Saving changes…
          </div>
        )}
        {result && (
          <div ref={feedback} tabIndex={-1} className="px-4 pt-3">
            <Message autoDismiss error={!result.ok}>
              {result.ok ? "Saved successfully." : result.error}
            </Message>
            {Object.entries(result.fields ?? {}).map(([field, message]) => (
              <p key={field} className="text-danger text-sm mt-1">
                {field.replaceAll("_", " ")}: {message}
              </p>
            ))}
          </div>
        )}
        {view === "home" && <div className="p-4"><InstallCard compact/></div>}
        <fieldset disabled={busy} className="min-w-0">
          {content()}
        </fieldset>
        <Pagination data={data} />
        {order && view === "order-detail" && (
          <div className="px-4 pt-4 space-y-4">
            {data.role !== "staff" && <OrderCredit key={`${order.id}-${order.revision}`} order={order}/>}
            {data.role !== "staff" && order.status === "awaiting_payment" && ["unpaid","failed"].includes(order.paymentStatus) && <Link replace className="block text-primary font-semibold" href={merchantUrl("order-edit",{id:order.id})}>Edit order →</Link>}
            <Link
              className="text-primary text-sm"
              replace href={merchantUrl("receipt", { id: order.id })}
            >
              Business receipt
            </Link>
            <div className="mt-4">
              <Btn
                full
                variant="secondary"
                onClick={() => void run("share", { id: order.id })}
              >
                Create customer status link
              </Btn>
              {shareLink?.orderId === order.id && (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-ink-secondary">
                    Anyone with this link can see the items and status for 30
                    days. Customer contact details stay private.
                  </p>
                  <input
                    readOnly
                    aria-label="Customer status link"
                    value={shareLink.url}
                    className="w-full border border-border bg-surface rounded-xl p-3 text-xs"
                  />
                  <Btn
                    small
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(shareLink.url);
                        setResult({ ok: true });
                      } catch {
                        setResult({
                          ok: false,
                          error:
                            "Couldn’t copy. Select the link above and copy it manually."
                        });
                      }
                    }}
                  >
                    Copy link
                  </Btn>
                </div>
              )}
            </div>
          </div>
        )}
        {order && view === "order-detail" && <section className="p-4"><h2 className="font-semibold mb-3">Order activity</h2><AuditList events={data.audit}/></section>}
        {(
          <BottomNav
            active={view === "home" ? "home" : view.includes("order") || view === "receipt" ? "orders" : view.includes("customer") ? "customers" : "more"}
            onNewOrder={startOrder}
          />
        )}
      </main>
    </div>
  );
}
