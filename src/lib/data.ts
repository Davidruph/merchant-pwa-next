import {paymentConfigured,paymentMode} from '@/lib/paystack/server';
import "server-only";
import { z } from "zod";
import { notFound, redirect } from "next/navigation";
import { requireMerchant } from "./auth";
import { PAGE_SIZE, pageNumber } from "./domain/schemas";
import type {
  Business,
  Customer,
  MerchantData,
  Order,
  OrderStatus,
  PaymentStatus
} from "./domain/types";

const views = new Set([
  "debts", "new-debt", "customer-debts",
  "guide",
  "home",
  "orders",
  "customers",
  "more",
  "new-order-customer",
  "new-order-items",
  "new-order-fulfilment",
  "order-detail",
  "order-edit",
  "order-request-payment",
  "order-arrange-delivery",
  "customer-detail",
  "settings-business",
  "settings-team",
  "settings-privacy",
  "settings-app",
  "expenses",
  "payments",
  "notifications",
  "receipt",
  "analytics"
]);
const statuses = new Set([
  "awaiting_payment",
  "processing",
  "ready",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "owing",
  "overdue"
]);
type RawCustomer = {
  id: string;
  name: string;
  phone: string;
  order_count?: number;
  total_spent_kobo?: number;
  outstanding_kobo?: number;
  overdue_kobo?: number;
};
type RawOrder = {
  opening_debt?: boolean;
  received_kobo?: number;
  credit_allowed?: boolean;
  payment_due_on?: string;
  customer_payment_fee_kobo?:number;
  payment_method?: "cash"|"bank_transfer";
  payment_requests?: {id:string;amount_kobo:number;provider:string;status:string;paid_at:string|null;recorded_by:string|null;note:string|null}[]|null;
  revision:number; paid_at?:string;
  id: string;
  number: number;
  customers: RawCustomer;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_simulated: boolean;
  subtotal_kobo: number;
  delivery_fee_kobo: number;
  total_kobo: number;
  fulfilment: "delivery" | "pickup";
  address: string;
  created_at: string;
  updated_at: string;
  order_items?: {
    id:string; image_path?:string;
    description: string;
    quantity: number;
    unit_price_kobo: number;
  }[];
  order_status_history?: { status: string; created_at: string }[];
};
function customer(c: RawCustomer): Customer {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    orderCount: Number(c.order_count ?? 0),
    outstanding: Number(c.outstanding_kobo ?? 0),
    overdue: Number(c.overdue_kobo ?? 0),
    totalSpent: Number(c.total_spent_kobo ?? 0)
  };
}
function order(o: RawOrder): Order {
  const receipts=(o.payment_requests??[]).filter(p=>p.status==='paid').sort((a,b)=>(a.paid_at??'').localeCompare(b.paid_at??''));
  const payment=receipts.at(-1);
  return {
    id: o.id,
    openingDebt:o.opening_debt,
    received: Number(o.received_kobo??0),
    creditAllowed: o.credit_allowed,
    dueOn: o.payment_due_on,
    receipts,
    revision: Number(o.revision), paidAt:payment?.paid_at??o.paid_at,
    number: `ORD-${String(o.number).padStart(4, "0")}`,
    customer: customer(o.customers),
    status: o.status,
    paymentStatus: o.payment_status,
    paymentMethod: o.payment_method,
    customerPaymentFee:Number(o.customer_payment_fee_kobo??0),
    simulated: o.payment_simulated,
    items: (o.order_items ?? []).map((i) => ({
      id:i.id, imagePath:i.image_path ?? undefined,
      description: i.description,
      quantity: i.quantity,
      unitPrice: Number(i.unit_price_kobo)
    })),
    subtotal: Number(o.subtotal_kobo),
    deliveryFee: Number(o.delivery_fee_kobo),
    total: Number(o.total_kobo),
    fulfilment: o.fulfilment,
    address: o.address,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    history: (o.order_status_history ?? []).sort((a, b) =>
      a.created_at.localeCompare(b.created_at)
    )
  };
}
function check(error: unknown) {
  if (error) throw new Error("Unable to load business data. Please retry.");
}

export async function loadMerchant(
  params: Record<string, string | string[] | undefined>
): Promise<MerchantData> {
  const { db, user, member, businessId } = await requireMerchant();
  if (member.role === "rider") redirect("/rider");
  const view =
    typeof params.view === "string" && views.has(params.view)
      ? params.view
      : "home";
  const page = pageNumber(params.page);
  const start = (page - 1) * PAGE_SIZE;
  const query =
    view !== "home" && typeof params.q === "string"
      ? params.q
          .slice(0, 100)
          .replace(/[%_\\,().]/g, "")
          .trim()
      : "";
  const status =
    view !== "home" && typeof params.status === "string" && statuses.has(params.status)
      ? params.status
      : "all";
  const id =
    typeof params.id === "string" &&
    z.string().uuid().safeParse(params.id).success
      ? params.id
      : null;
  const business = { ...(member.businesses as unknown as Business) };
  const result: MerchantData = {
    paymentIntent:params.mode==="link"?"link":"record",
    paymentMode: paymentConfigured()?paymentMode():'unconfigured',
    analytics: null,
    audit: [],
    businesses: [],
    pendingInvitations: [],
    business,
    email: user.email ?? "",
    userId: user.id,
    role: member.role,
    view,
    page,
    count: 0,
    query,
    status,
    attentionOrders: [],
    orders: [],
    customers: [],
    order: null,
    customer: null,
    expenses: [],
    paymentHistory: [],
    payments: [],
    notifications: [],
    members: [],
    invitations: [],
    preferences: {
      notifications: true,
      payment_alerts: true,
      order_updates: true,
      timezone: "Africa/Lagos"
    },
    stats: { revenue: 0, paid_count: 0, order_count: 0, simulated_total: 0 }
  };
  // Start independent reads together. Only timezone/preference-dependent queries wait.
  const preferences = (async () => {
    if (!["home", "settings-app", "notifications", "analytics"].includes(view))
      return;
    const response = await db
      .from("profiles")
      .select("preferences")
      .eq("id", user.id)
      .maybeSingle();
    check(response.error);
    result.preferences = response.data?.preferences ?? result.preferences;
  })();
  const jobs: Promise<void>[] = [preferences];
  if (["home", "orders", "customer-detail", "customer-debts"].includes(view))
    jobs.push(
      (async () => {
        let request = db
          .from("orders")
          .select(
            "*, customers!inner(*), order_items(description,quantity,unit_price_kobo)",
            view === "home" ? undefined : { count: "exact" }
          )
          .eq("business_id", businessId)
          .order("created_at", { ascending: false })
          .order("id");
        if (view === "customer-detail" || view === "customer-debts") {
          if (!id) notFound();
          request = request.eq("customer_id", id);
        }
        if (view === "customer-debts" || status === "owing" || status === "overdue") {
          request = request.neq("status", "cancelled").neq("payment_status", "paid").eq("payment_simulated", false).gt("total_kobo",0);
          if (status === "overdue") request = request.lt("payment_due_on", new Date().toLocaleDateString("en-CA", {timeZone:"Africa/Lagos"}));
        } else if (status !== "all") request = request.eq("status", status);
        if (query) {
          if (/^\d+$/.test(query.replace(/^ORD-/i, "")))
            request = request.eq("number", Number(query.replace(/^ORD-/i, "")));
          else request = request.ilike("customers.name", `${query}%`);
        }
        const response = await request.range(
          view === "home" ? 0 : start,
          view === "home" ? 4 : start + PAGE_SIZE - 1
        );
        check(response.error);
        result.orders = (response.data as unknown as RawOrder[]).map(order);
        result.count = response.count ?? 0;
      })()
    );
  if (["customers", "new-order-customer", "customer-detail", "order-edit", "debts", "new-debt", "customer-debts"].includes(view))
    jobs.push(
      (async () => {
        let request = db
          .from("customer_summaries")
          .select("*", { count: "exact" })
          .eq("business_id", businessId)
          .order("created_at", { ascending: false })
          .order("id");
        if (view === "customer-detail" || view === "customer-debts") {
          if (!id) notFound();
          request = request.eq("id", id);
        }
        if (view === "debts" || (view === "customers" && (status === "owing" || status === "overdue"))) request = request.gt(status === "overdue" ? "overdue_kobo" : "outstanding_kobo", 0);
        if (query)
          request = request.or(`name.ilike.${query}%,phone.ilike.${query}%`);
        const response = await request.range(
          ["customer-detail","customer-debts"].includes(view) ? 0 : start,
          ["customer-detail","customer-debts"].includes(view) ? 0 : start + PAGE_SIZE - 1
        );
        check(response.error);
        result.customers = (response.data as RawCustomer[]).map(customer);
        if (view === "customer-detail" || view === "customer-debts") {
          result.customer = result.customers[0] ?? null;
          if (!result.customer) notFound();
        } else result.count = response.count ?? 0;
      })()
    );
  if (
    [
      "order-detail",
  "order-edit",
      "order-request-payment",
      "order-arrange-delivery",
      "receipt"
    ].includes(view)
  )
    jobs.push(
      (async () => {
        if (!id) notFound();
        const response = await db
          .from("orders")
          .select("*,customers(*),order_items(*),order_status_history(*),payment_requests(id,amount_kobo,provider,status,paid_at,recorded_by,note)")
          .eq("business_id", businessId)
          .eq("id", id)
          .maybeSingle();
        check(response.error);
        if (!response.data) notFound();
        result.order = order(response.data as unknown as RawOrder);
        if (view === 'receipt') {
          const account = await db.rpc('receipt_payment_details', {bid:businessId, oid:id});
          check(account.error);
          result.receiptBank = account.data;
        }
      })()
    );
  if (["home","debts"].includes(view)) jobs.push((async()=>{
    const response=await db.rpc('debt_summary',{bid:businessId});check(response.error);result.debtSummary=response.data;
  })());
  if (view==='new-debt'&&typeof params.customer==='string'&&z.string().uuid().safeParse(params.customer).success) jobs.push((async()=>{
    const response=await db.from('customer_summaries').select('*').eq('business_id',businessId).eq('id',params.customer as string).maybeSingle();check(response.error);if(!response.data)notFound();result.customer=customer(response.data as RawCustomer);
  })());
  if (view === "home") {
    jobs.push(
      (async () => {
        await preferences;
        const response = await db.rpc("dashboard_stats", {
          bid: businessId,
          zone: result.preferences.timezone
        });
        check(response.error);
        result.stats = response.data;
      })()
    );
    jobs.push(
      (async () => {
        const response = await db
          .from("orders")
          .select("*,customers(*)")
          .eq("business_id", businessId)
          .in("status", ["awaiting_payment", "ready"])
          .order("created_at", { ascending: false })
          .order("id")
          .limit(3);
        check(response.error);
        result.attentionOrders = (response.data as unknown as RawOrder[]).map(
          order
        );
      })()
    );
  }
  if (view === "expenses")
    jobs.push(
      (async () => {
        let request = db
          .from("expenses")
          .select("*", { count: "exact" })
          .eq("business_id", businessId)
          .order("spent_on", { ascending: false })
          .order("id");
        if (query) request = request.ilike("description", `%${query}%`);
        const response = await request.range(start, start + PAGE_SIZE - 1);
        check(response.error);
        result.expenses = response.data ?? [];
        result.count = response.count ?? 0;
      })()
    );
  if (view === "payments")
    jobs.push(
      (async () => {
        const response = await db
          .from("payment_requests")
          .select("*", { count: "exact" })
          .eq("business_id", businessId)
          .order("created_at", { ascending: false })
          .order("id")
          .range(start, start + PAGE_SIZE - 1);
        check(response.error);
        result.payments = response.data ?? [];
        result.count = response.count ?? 0;
      })()
    );
  if (view === "notifications") jobs.push((async()=>{ const response=await db.from("notifications").select("id,message,created_at").eq("business_id",businessId).order("created_at",{ascending:false}).limit(30);check(response.error);result.notifications=response.data??[]; })());
  if (["notifications","order-detail","customer-detail"].includes(view)) jobs.push((async()=>{
    let request=db.from('audit_events').select('*',{count:'exact'}).eq('business_id',businessId).order('created_at',{ascending:false}).order('id');
    if (view==='order-detail') request=request.eq('order_id',id!);
    if (view==='customer-detail') request=request.eq('resource','customers').eq('resource_id',id!);
    const response=await request.range(view==='notifications'?start:0,view==='notifications'?start+PAGE_SIZE-1:19);check(response.error);result.audit=response.data??[];if(view==='notifications')result.count=response.count??0;
  })());
  if (view === "settings-team")
    jobs.push(
      (async () => {
        const responses = await Promise.all([
          db
            .from("business_members")
            .select("user_id,role,name", { count: "exact" })
            .eq("business_id", businessId)
            .order("created_at")
            .range(start, start + PAGE_SIZE - 1),
          db
            .from("business_invitations")
            .select("*")
            .eq("business_id", businessId)
            .order("created_at", { ascending: false })
            .limit(20)
        ]);
        responses.forEach((r) => check(r.error));
        result.members = responses[0].data ?? [];
        result.count = responses[0].count ?? 0;
        result.invitations = responses[1].data ?? [];
      })()
    );
  if (view === "order-request-payment")
    jobs.push(
      (async () => {
        const response = await db
          .from("payment_requests")
          .select("payment_events(event,created_at)")
          .eq("business_id", businessId)
          .eq("order_id", id!);
        check(response.error);
        result.paymentHistory = (response.data??[]).flatMap(p=>p.payment_events??[]).sort(
          (a, b) => a.created_at.localeCompare(b.created_at)
        );
      })()
    );
  if (view === "more")
    jobs.push(
      (async () => {
        const [choices, pending] = await Promise.all([
          db
            .from("business_members")
            .select("business_id,businesses(name)")
            .eq("user_id", user.id)
            .order("created_at")
            .limit(20),
          db.rpc("my_invitations")
        ]);
        check(choices.error);
        check(pending.error);
        result.businesses = (choices.data ?? []).map((m) => ({
          id: m.business_id,
          name: (m.businesses as unknown as { name: string }).name
        }));
        result.pendingInvitations = pending.data ?? [];
      })()
    );
  if (view === "analytics" && member.role !== "staff")
    jobs.push(
      (async () => {
        await preferences;
        const days = [7, 30, 90].includes(Number(params.days))
          ? Number(params.days)
          : 30;
        const response = await db.rpc("business_analytics", {
          bid: businessId,
          days,
          zone: result.preferences.timezone
        });
        check(response.error);
        result.analytics = response.data;
      })()
    );
  await Promise.all(jobs);
  return result;
}
