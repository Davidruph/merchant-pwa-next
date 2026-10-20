"use client";
import {DebtQuickActions} from "./MoneyOwed";
import { ThemePicker } from "@/components/theme/Theme";
import { InstallCard } from "@/components/pwa/Install";
import { PrivacySettingsButton } from "@/components/legal/PrivacyControls";
import { useRef, useState } from "react";
import { acceptInvitation, switchBusiness } from "@/lib/actions";
import Link from "./WorkspaceLink";
import { merchantUrl } from "@/lib/navigation";
import { useRouter } from "next/navigation";
import type { MerchantData, Order } from "@/lib/domain/types";
import { PAGE_SIZE } from "@/lib/domain/schemas";
import { EmptyState, Message, inputClass } from "@/components/ui/feedback";
import { Card, Icon, StatusBadge, PayBadge, fmt, timeAgo } from "./ui";
export { merchantUrl } from "@/lib/navigation";

export function Pagination({ data }: { data: MerchantData }) {
  if (data.count <= PAGE_SIZE && data.page === 1) return null;
  const params = {
    q: data.query,
    status: data.status,
    ...(data.customer ? { id: data.customer.id } : {})
  };
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between px-4 py-5 text-sm"
    >
      <span>
        {data.page > 1 && (
          <Link
            className="text-primary"
            href={merchantUrl(data.view, { ...params, page: data.page - 1 })}
          >
            ← Previous
          </Link>
        )}
      </span>
      <span>
        Page {data.page} of {Math.max(1, Math.ceil(data.count / PAGE_SIZE))}
      </span>
      <span>
        {data.page * PAGE_SIZE < data.count && (
          <Link
            className="text-primary"
            href={merchantUrl(data.view, { ...params, page: data.page + 1 })}
          >
            Next →
          </Link>
        )}
      </span>
    </nav>
  );
}
export function Search({
  data,
  placeholder = "Search"
}: {
  data: MerchantData;
  placeholder?: string;
}) {
  const router = useRouter();
  return (
    <form
      key={`${data.view}:${data.query}`}
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();

        const f = new FormData(e.currentTarget);

        router.push(
          merchantUrl(data.view, {
            q: String(f.get("q") ?? ""),
            status: data.status
          })
        );
      }}
    >
      <input
        name="q"
        aria-label={placeholder}
        defaultValue={data.query}
        placeholder={placeholder}
        maxLength={100}
        className={`${inputClass} min-w-0 flex-1`}
      />

      <button
        type="submit"
        className="shrink-0 whitespace-nowrap rounded-full border px-4 py-2 font-semibold text-primary"
      >
        Search
      </button>
    </form>
  );
}
export function OrderCards({ orders }: { orders: Order[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {orders.map((o) => (
        <Link
          className="block"
          key={o.id}
          href={merchantUrl("order-detail", { id: o.id })}
        >
          <Card>
            <div className="flex justify-between items-start">
              <div>
                <p className="font-semibold">{o.customer.name}</p>
                <p className="text-xs text-ink-secondary mt-1">
                  {o.number} · {timeAgo(o.createdAt)}
                </p>
              </div>
              <p className="font-bold tabular">{fmt(o.total)}</p>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {o.openingDebt?<span className="text-xs text-ink-secondary">Existing debt</span>:<StatusBadge status={o.status} />}
              <PayBadge status={o.paymentStatus} />
              {o.simulated && (
                <span className="text-xs text-warning">Test payment</span>
              )}
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );
}

function formatCurrentDate(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone
  }).formatToParts(new Date());

  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";

  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ];

  return `${day} ${months[Number(month) - 1]} ${year}`;
}

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

// Home answers three questions in order: what can I do, how is today going,
// and what needs me next. The install suggestion stays first while it applies.
export function HomeScreen({ data }: { data: MerchantData }) {
  const date = formatCurrentDate(data.preferences.timezone);
  const debts = data.debtSummary;

  return (
    <div className="px-4 pt-8 lg:pt-12 space-y-6">
      <InstallCard compact/>
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-ink-secondary">{date} · {greeting(data.preferences.timezone)}</p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-1 break-words">
            Hello, {data.business.name}
          </h1>
        </div>
        <Link
          aria-label="Notifications"
          href={merchantUrl("notifications")}
          className="grid h-11 w-11 shrink-0 place-items-center border border-border bg-surface rounded-2xl shadow-card text-ink-secondary hover:text-ink"
        >
          <Icon.Bell />
        </Link>
      </header>
      <DebtQuickActions manager={data.role!=="staff"}/>
      <section aria-label="Today at a glance" className="grid gap-3 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl bg-deep p-5 text-white shadow-lift">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <p className="text-sm text-white/75">Today’s revenue</p>
          <p className="text-3xl font-bold tabular mt-2">{fmt(data.stats.revenue)}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full bg-white/12 px-2.5 py-1">{data.stats.paid_count} payments received</span>
            <span className="rounded-full bg-white/12 px-2.5 py-1">{data.stats.order_count} new orders</span>
          </div>
        </div>
        {debts&&<Link className="group flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-card hover:border-primary/40" href={merchantUrl("debts")}>
          <p className="flex items-center gap-2 text-sm text-ink-secondary"><Icon.Wallet className="text-warning"/>Money customers owe you</p>
          <p className="text-3xl font-bold tabular mt-2">{fmt(debts.outstanding)}</p>
          <p className="mt-auto pt-4 flex items-center justify-between gap-3 text-sm">
            <span className="text-ink-secondary">{debts.customers} customers{debts.overdue>0&&<> · <span className="font-semibold text-danger">{fmt(debts.overdue)} overdue</span></>}</span>
            <span className="inline-flex items-center gap-1 font-semibold text-primary">View money owed<Icon.Arrow className="transition-transform group-hover:translate-x-0.5"/></span>
          </p>
        </Link>}
      </section>
      {data.stats.simulated_total > 0 && (
        <p className="text-xs text-warning bg-warning-soft rounded-xl p-3">
          Test payments today: {fmt(data.stats.simulated_total)}. Excluded from
          revenue; no money moved.
        </p>
      )}
      {data.orders.length === 0 && <Link href={merchantUrl("guide")} className="flex items-center gap-4 rounded-2xl border border-primary/20 bg-primary-soft p-5">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-surface text-primary shadow-card"><Icon.Spark/></span>
        <span><span className="block font-semibold text-primary">Your first order, step by step →</span>
        <span className="mt-1 block text-sm text-ink-secondary">Get set up, collect payment and complete your first delivery or pickup.</span></span>
      </Link>}
      {data.attentionOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-warning-soft text-warning"><Icon.Alert /></span> Needs Attention
            <span className="ml-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">{data.attentionOrders.length}</span>
          </h2>
          <OrderCards orders={data.attentionOrders} />
        </section>
      )}
      <section className="space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-semibold">Recent orders</h2>
          <Link className="inline-flex items-center gap-1 text-sm font-semibold text-primary" href={merchantUrl("orders")}>
            View all <Icon.Arrow/>
          </Link>
        </div>
        {data.orders.length ? (
          <OrderCards orders={data.orders} />
        ) : (
          <EmptyState
            title="Your first order starts here"
            description="Add a customer and their items to get things moving."
            href={merchantUrl("new-order-customer")}
            action="Create first order"
          />
        )}
      </section>
    </div>
  );
}
export function OrdersScreen({ data }: { data: MerchantData }) {
  return (
    <div className="px-4 pt-12 space-y-4">
      <h1 className="text-2xl font-bold">Orders</h1>
      <Search data={data} placeholder="Customer name prefix or order number" />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          "all",
          "owing",
          "overdue",
          "awaiting_payment",
          "processing",
          "ready",
          "out_for_delivery",
          "delivered",
          "cancelled"
        ].map((s) => (
          <Link
            key={s}
            href={merchantUrl("orders", { status: s, q: data.query })}
            className={`whitespace-nowrap text-sm px-3 py-2 rounded-xl border ${data.status === s ? "bg-primary text-white border-primary" : "bg-surface border-border"}`}
          >
            {s === "all" ? "All" : s.replaceAll("_", " ")}
          </Link>
        ))}
      </div>
      {data.orders.length ? (
        <OrderCards orders={data.orders} />
      ) : (
        <EmptyState
          title={
            data.query || data.status !== "all"
              ? "No matching orders"
              : "No orders yet"
          }
          description={
            data.query || data.status !== "all"
              ? "Try another search or choose All."
              : "Create an order to track payment and delivery."
          }
          href={merchantUrl("new-order-customer")}
          action="Create order"
        />
      )}
    </div>
  );
}
export function CustomersScreen({ data }: { data: MerchantData }) {
  return (
    <div className="px-4 pt-12 space-y-4">
      <h1 className="text-2xl font-bold">Customers</h1>
      <nav aria-label="Customer balances" className="flex gap-4 text-sm text-primary">{[["all","All"],["owing","Owing money"],["overdue","Overdue"]].map(([status,label])=><Link key={status} aria-current={data.status===status?"page":undefined} href={merchantUrl("customers",{status,q:data.query})}>{label}</Link>)}</nav>
      <Search data={data} placeholder="Name or phone prefix" />
      {data.customers.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {data.customers.map((c) => (
            <Link
              key={c.id}
              href={merchantUrl("customer-detail", { id: c.id })}
              className="block"
            >
              <Card>
                <div className="flex justify-between">
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-xs text-ink-secondary mt-1">{c.phone}</p>
                  </div>
                  <Icon.ChevronRight />
                </div>
                <p className="text-xs text-ink-secondary mt-3">
                  {c.orderCount} orders · {fmt(c.totalSpent)} spent (real
                  payments)
                </p>
                {(c.outstanding??0)>0&&<p className="text-sm font-semibold mt-2">Owes {fmt(c.outstanding??0)}</p>}
                {(c.overdue??0)>0&&<p className="text-sm text-warning">{fmt(c.overdue??0)} overdue</p>}
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title={data.query ? "No matching customers" : "No customers yet"}
          description={
            data.query
              ? "Try a different name or phone number."
              : "Add your first customer below or when creating an order."
          }
        />
      )}
    </div>
  );
}
export function MoreScreen({
  data,
  onSignOut
}: {
  data: MerchantData;
  onSignOut: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function choose(id: string, invitation = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await (invitation
        ? acceptInvitation(id)
        : switchBusiness(id));
      if (result.ok) window.location.replace("/dashboard");
      else setError(result.error!);
    } catch {
      setError("Couldn’t switch business. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const sections = [
    {
      title: "Business",
      items: [
        ["First-order guide", "From setup to delivery or pickup", "guide"],
        [
          "Business Settings",
          "Name, phone, what you sell",
          "settings-business"
        ],
        ["Team Members", "Roles & invitations", "settings-team"],
        ["Expenses", "Track business spending", "expenses"],
        ...(data.role !== "staff"
          ? [["Analytics", "Trends, products & spending", "analytics"], ["Fulfilment", "Imports, riders & remittances", "fulfilment"]]
          : []),
        ["Money owed", "Customer debts & repayments", "debts"],
        ["Payments", "Payment links & transactions", "payments"],
        ["Activity", "Order and payment updates", "notifications"]
      ]
    },
    {
      title: "Account",
      items: [
        ["Privacy & Security", "Your data and exports", "settings-privacy"],
        ["App Settings", "Notifications, timezone", "settings-app"]
      ]
    }
  ];
  return (
    <div className="px-4 pt-12 space-y-5">
      <Card>
        <div className="flex gap-4 items-center">
          <div className="w-12 h-12 rounded-full bg-primary-soft text-primary font-bold flex items-center justify-center">
            {data.business.name.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <h1 className="font-bold">{data.business.name}</h1>
            <p className="text-sm text-ink-secondary break-all">{data.email}</p>
            <p className="text-xs text-primary capitalize">{data.role}</p>
          </div>
        </div>
      </Card>
      <Link href="/support" className="block rounded-2xl border border-border bg-surface p-5"><span className="font-semibold text-primary">Help &amp; Support →</span><p className="text-sm text-ink-secondary mt-1">Report a problem and follow replies</p></Link>
      <Card><ThemePicker/><p className="mt-2 text-xs text-ink-secondary">Choose a theme for this device, or follow its system setting.</p></Card>
      {error && <Message error>{error}</Message>}
      {data.businesses.length > 1 && (
        <label className="block text-sm">
          Switch business
          <select
            disabled={busy}
            value={data.business.id}
            onChange={(e) => void choose(e.target.value)}
            className={`${inputClass} mt-2`}
          >
            {data.businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {data.pendingInvitations.map((i) => (
        <Card key={i.id}>
          <p className="font-semibold">Invitation to {i.business_name}</p>
          <p className="text-xs text-ink-secondary my-2">Join as {i.role}</p>
          <button
            disabled={busy}
            className="text-primary text-sm font-semibold"
            onClick={() => void choose(i.id, true)}
          >
            {busy ? "Joining…" : "Accept invitation"}
          </button>
        </Card>
      ))}
      {sections.map((s) => (
        <section key={s.title}>
          <h2 className="text-xs font-semibold text-ink-secondary uppercase tracking-wide mb-2">
            {s.title}
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {s.items.map(([title, sub, view]) => (
              <Link
                prefetch={true}
                key={view}
                href={merchantUrl(view)}
                className="block"
              >
                <Card>
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-sm">{title}</p>
                      <p className="text-xs text-ink-secondary">{sub}</p>
                    </div>
                    <Icon.ChevronRight />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <InstallCard/>
      <button
        onClick={onSignOut}
        className="w-full p-4 text-danger bg-danger-soft rounded-2xl border border-border font-medium text-sm"
      >
        Sign out
      </button>
      <nav
        aria-label="Legal"
        className="flex flex-wrap items-center justify-center gap-4 text-xs"
      >
        <Link href="/terms">Terms & conditions</Link>
        <Link href="/privacy">Privacy notice</Link>
        <PrivacySettingsButton />
      </nav>
      <p className="text-center text-xs text-ink-secondary">
        Kanti · Built for Nigerian merchants
      </p>
    </div>
  );
}
