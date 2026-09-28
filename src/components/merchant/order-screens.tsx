"use client";
import {BalanceSummary} from './OrderBalance';
import {balanceDue} from '@/lib/domain/balances';
import { useState } from "react";
import { toKobo, customerSchema, itemSchema } from "@/lib/domain/schemas";
import ItemEditor, { ItemImage } from "./ItemEditor";
import ContactPicker from "./ContactPicker";
import type {
  Order,
  OrderItem,
  OrderStatus,
  Customer
} from "@/lib/domain/types";
import {
  Icon,
  TopBar,
  Input,
  Btn,
  Card,
  Divider,
  fmt,
  fmtK,
  StatusBadge,
  PayBadge,
  timeAgo,
  STATUS_LABEL
} from "./ui";
export function MoneyInput({
  value,
  onChange,
  label
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const [raw, setRaw] = useState(value ? String(value / 100) : "");
  const [error, setError] = useState("");
  return (
    <div>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        aria-invalid={Boolean(error)}
        placeholder="0.00"
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          try {
            onChange(e.target.value === "" ? 0 : toKobo(e.target.value));
            setError("");
          } catch {
            onChange(Number.NaN);
            setError("Use a positive amount with at most two decimal places.");
          }
        }}
        className="w-full h-10 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 tabular"
      />
      {error && (
        <p role="alert" className="text-xs text-danger mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
export function OrderDetailScreen({
  order,
  onBack,
  onRequestPayment,
  onArrangeDelivery,
  onAdvanceStatus
}: {
  order: Order;
  onBack: () => void;
  onRequestPayment: () => void;
  onArrangeDelivery: () => void;
  onAdvanceStatus: (o: Order) => void;
}) {
  return (
    <div className="flex flex-col">
      <TopBar title={order.number} onBack={onBack} />
      <div className="px-4 py-4 flex flex-col gap-4">
        {/* Status banner */}
        <div
          className={`rounded-2xl px-4 py-3 flex items-center justify-between ${
            order.paymentStatus === "paid"
              ? "bg-success-soft"
              : order.status === "cancelled"
                ? "bg-danger-soft"
                : "bg-warning-soft"
          }`}
        >
          <div>
            <p
              className={`font-semibold text-sm ${order.paymentStatus === "paid" ? "text-success" : "text-warning"}`}
            >
              {order.paymentStatus === "paid"
                ? order.simulated
                  ? "Test payment"
                  : "Payment confirmed"
                : order.paymentStatus === "partial" ? "Partially paid" : "Awaiting payment"}
            </p>
            <p className="text-xs text-ink-secondary mt-0.5">
              Updated {timeAgo(order.updatedAt)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusBadge status={order.status} />
            <PayBadge status={order.paymentStatus} />
          </div>
        </div>

        {/* Customer */}
        <Card>
          <p className="text-xs text-ink-secondary mb-2 uppercase tracking-wide font-semibold">
            Customer
          </p>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-ink">{order.customer.name}</p>
              <p className="text-sm text-ink-secondary">
                {order.customer.phone}
              </p>
            </div>
            <a
              href={`https://wa.me/${order.customer.phone.replace(/\D/g, "")}`}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#25D366]/10 text-[#25D366] text-sm font-medium"
            >
              <Icon.WhatsApp />
              Chat
            </a>
          </div>
        </Card>

        {/* Items */}
        <Card>
          <p className="text-xs text-ink-secondary mb-3 uppercase tracking-wide font-semibold">
            Order Items
          </p>
          <div className="flex flex-col gap-2">
            {order.items.map((item, i) => (
              <div key={i} className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-ink">
                    <ItemImage item={item}/>{item.description || 'Photo item'}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Qty {item.quantity} × {fmt(item.unitPrice)}
                  </p>
                </div>
                <p className="tabular text-sm font-semibold text-ink">
                  {fmt(item.quantity * item.unitPrice)}
                </p>
              </div>
            ))}
            <Divider />
            <div className="flex justify-between text-sm text-ink-secondary">
              <span>Subtotal</span>
              <span className="tabular">{fmt(order.subtotal)}</span>
            </div>
            {order.deliveryFee > 0 && (
              <div className="flex justify-between text-sm text-ink-secondary">
                <span>Delivery fee</span>
                <span className="tabular">{fmt(order.deliveryFee)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-ink">
              <span>Total</span>
              <span className="tabular">{fmt(order.total)}</span>
            </div>
          </div>
        </Card>

        <BalanceSummary order={order}/>

        {/* Fulfilment */}
        <Card>
          <p className="text-xs text-ink-secondary mb-2 uppercase tracking-wide font-semibold">
            Fulfilment
          </p>
          <div className="flex items-center gap-2 text-sm">
            <Icon.Truck />
            <span className="font-medium text-ink capitalize">
              {order.fulfilment}
            </span>
          </div>
          {order.address && (
            <p className="text-sm text-ink-secondary mt-1 ml-6">
              {order.address}
            </p>
          )}
        </Card>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          {order.paymentStatus !== "paid" && order.status !== "cancelled" && (
            <Btn full onClick={onRequestPayment}>
              Request Payment
            </Btn>
          )}

          {order.status === "processing" && (
            <Btn
              full
              variant="secondary"
              onClick={() => onAdvanceStatus({ ...order, status: "ready" })}
            >
              Mark Ready
            </Btn>
          )}
          {order.status === "ready" && order.fulfilment === "delivery" && (
            <Btn full variant="secondary" onClick={onArrangeDelivery}>
              <Icon.Truck />
              Arrange Delivery
            </Btn>
          )}
          {order.status === "ready" && order.fulfilment === "pickup" && (
            <Btn
              full
              variant="secondary"
              onClick={() => onAdvanceStatus({ ...order, status: "delivered" })}
            >
              Mark Picked Up
            </Btn>
          )}
          {order.status === "out_for_delivery" && (
            <Btn
              full
              variant="secondary"
              onClick={() => onAdvanceStatus({ ...order, status: "delivered" })}
            >
              Mark Delivered
            </Btn>
          )}
          {["awaiting_payment", "processing", "ready"].includes(
            order.status
          ) && !(balanceDue(order)>0&&((order.received??0)>0||order.creditAllowed)) && (
            <Btn
              full
              variant="danger"
              onClick={() => {
                if (window.confirm("Cancel this order?"))
                  onAdvanceStatus({ ...order, status: "cancelled" });
              }}
            >
              Cancel Order
            </Btn>
          )}
        </div>

        {/* Order timeline */}
        <Card>
          <p className="text-xs text-ink-secondary mb-3 uppercase tracking-wide font-semibold">
            Timeline
          </p>
          <div className="flex flex-col gap-3">
            {order.history
              .map((h) => ({
                label: STATUS_LABEL[h.status as OrderStatus] ?? h.status,
                time: h.created_at,
                done: true
              }))
              .map((step, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${step.done ? "bg-success" : "bg-border"}`}
                  >
                    {step.done && (
                      <span className="text-white">
                        <Icon.Check />
                      </span>
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-sm font-medium ${step.done ? "text-ink" : "text-ink-secondary"}`}
                    >
                      {step.label}
                    </p>
                    {step.done && (
                      <p className="text-xs text-ink-secondary">
                        {timeAgo(step.time)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function ArrangeDeliveryScreen({
  order,
  onBack,
  onConfirm
}: {
  order: Order;
  onBack: () => void;
  onConfirm: (rider: string, riderPhone: string) => void;
}) {
  const [rider, setRider] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  return (
    <div className="flex flex-col pb-10">
      <TopBar title="Arrange Delivery" onBack={onBack} />
      <div className="px-4 py-4 flex flex-col gap-5">
        <Card className="bg-primary-soft !border-primary/20">
          <p className="text-xs text-primary uppercase tracking-wide font-semibold mb-2">
            Delivering to
          </p>
          <p className="font-semibold text-ink">{order.customer.name}</p>
          <p className="text-sm text-ink-secondary mt-0.5">{order.address}</p>
        </Card>
        <Input
          label="Rider name (optional)"
          placeholder="e.g. Tunde"
          value={rider}
          onChange={setRider}
        />
        <Input
          label="Rider phone (optional)"
          placeholder="+234 801 234 5678"
          value={riderPhone}
          onChange={setRiderPhone}
          type="tel"
          hint="For internal records only — not shared with customer"
        />
        <Btn full onClick={() => onConfirm(rider, riderPhone)}>
          <Icon.Truck />
          Confirm & Mark Out for Delivery
        </Btn>
        <p className="text-center text-sm text-ink-secondary">
          The customer will see &ldquo;Out for delivery&rdquo; on their order
          page
        </p>
      </div>
    </div>
  );
}

// ─── New Order Flow ───────────────────────────────────────────────────────────

export function NewOrderCustomer({
  customers,
  onNext,
  onBack
}: {
  customers: Customer[];
  onNext: (c: Customer) => void;
  onBack: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("+234");
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <div className="flex flex-col pb-10">
      <TopBar
        title="New Order"
        onBack={onBack}
        action={<span className="text-xs text-ink-secondary">Step 1 of 3</span>}
      />
      <div className="px-4 py-3">
        <p className="text-sm font-medium text-ink mb-3">
          Select or add customer
        </p>
        {!creating && (
          <>
            <div className="flex flex-col gap-2 mb-4">
              {customers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onNext(c)}
                  className="w-full flex items-center justify-between p-4 bg-surface border border-border rounded-2xl active:scale-[0.99]"
                >
                  <div className="text-left">
                    <p className="font-semibold text-ink text-sm">{c.name}</p>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      {c.phone} · {c.orderCount} orders
                    </p>
                  </div>
                  <span className="tabular text-xs text-ink-secondary">
                    {fmtK(c.totalSpent)}
                  </span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setCreating(true)}
              className="w-full flex items-center gap-3 p-4 bg-primary-soft border border-primary/20 rounded-2xl text-primary font-medium text-sm"
            >
              <span className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center">
                <Icon.Plus />
              </span>
              Add new customer
            </button>
          </>
        )}
        {creating && (
          <div className="flex flex-col gap-4">
            <ContactPicker onSelect={contact=>{setNewName(contact.name);setNewPhone(contact.phone);setErrors({});}}/>
            <Input
              label="Full name"
              error={errors.name}
              placeholder="Customer name"
              value={newName}
              onChange={setNewName}
            />
            <Input
              label="WhatsApp phone"
              error={errors.phone}
              placeholder="+234 801 234 5678"
              value={newPhone}
              onChange={setNewPhone}
              type="tel"
            />
            <Btn
              full
              onClick={() => {
                const validation = customerSchema.safeParse({
                  name: newName,
                  phone: newPhone
                });
                if (!validation.success) {
                  setErrors(
                    Object.fromEntries(
                      validation.error.issues.map((i) => [
                        i.path.join("."),
                        i.message
                      ])
                    )
                  );
                  return;
                }
                setErrors({});
                onNext({
                  id: "new",
                  name: newName,
                  phone: newPhone,
                  orderCount: 0,
                  totalSpent: 0
                });
              }}
              disabled={!newName || newPhone.length < 7}
            >
              Continue with this customer
            </Btn>
            <button
              onClick={() => setCreating(false)}
              className="text-center text-sm text-primary"
            >
              Back to search
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function NewOrderItems({customer,initialItems=[],onItemsChange,onNext,onBack}:{customer:Customer;initialItems?:OrderItem[];onItemsChange:(items:OrderItem[])=>void;onNext:(items:OrderItem[])=>void;onBack:()=>void}) {
 const items:OrderItem[]=initialItems.length?initialItems:[{clientKey:'first',description:'',quantity:1,unitPrice:0}];
 const [uploading,setUploading]=useState(false);
 const valid=items.every(item=>itemSchema.safeParse({description:item.description,image_path:item.imagePath,quantity:item.quantity,unit_price_kobo:item.unitPrice}).success);
 return <div><TopBar title="New Order" onBack={onBack} action={<span className="text-xs">Step 2 of 3</span>}/><div className="p-4 space-y-4"><Card><p className="font-semibold">{customer.name}</p><p className="text-sm text-ink-secondary">{customer.phone}</p></Card><ItemEditor items={items} onChange={onItemsChange} onUploading={setUploading}/><p className="font-semibold text-right">Subtotal {fmt(items.reduce((sum,item)=>sum+item.quantity*item.unitPrice,0))}</p><Btn full disabled={!valid||uploading} onClick={()=>onNext(items)}>Continue to delivery</Btn></div></div>;
}

export function NewOrderFulfilment({
  initialFulfilment, onChange,
  customer,
  items,
  onConfirm,
  onBack
}: {
  initialFulfilment?:{method:"delivery"|"pickup";address:string;fee:number};
  onChange:(value:{method:"delivery"|"pickup";address:string;fee:number})=>void;
  customer: Customer;
  items: OrderItem[];
  onConfirm: (
    method: "delivery" | "pickup",
    address: string,
    fee: number
  ) => void;
  onBack: () => void;
}) {
  const current=initialFulfilment??{method:'delivery' as const,address:'',fee:0};
  const {method,address,fee}=current;
  const setMethod=(method:'delivery'|'pickup')=>onChange({...current,method});
  const setAddress=(address:string)=>onChange({...current,address});
  const setFee=(fee:number)=>onChange({...current,fee});
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const total = subtotal + (method === "pickup" ? 0 : fee);

  return (
    <div className="flex flex-col pb-10">
      <TopBar
        title="New Order"
        onBack={onBack}
        action={<span className="text-xs text-ink-secondary">Step 3 of 3</span>}
      />
      <div className="px-4 py-3 flex flex-col gap-4">
        <div>
          <p className="font-semibold">{customer.name}</p><p className="text-sm text-ink-secondary mb-4">{customer.phone}</p><p className="text-sm font-medium text-ink mb-2">Fulfilment method</p>
          <div className="grid grid-cols-2 gap-2">
            {(["delivery", "pickup"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`h-14 rounded-2xl border-2 font-semibold text-sm capitalize flex items-center justify-center gap-2 ${method === m ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink-secondary"}`}
              >
                {m === "delivery" ? <Icon.Truck /> : <Icon.Package />}
                {m}
              </button>
            ))}
          </div>
        </div>
        {method === "delivery" && (
          <>
            <Input
              label="Delivery address"
              placeholder="Street, area, city"
              value={address}
              onChange={setAddress}
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-ink">
                Delivery fee (₦)
              </label>
              <MoneyInput
                label="Delivery fee in naira"
                value={fee}
                onChange={setFee}
              />
            </div>
          </>
        )}
        <Card>
          <p className="text-xs text-ink-secondary mb-3 uppercase tracking-wide font-semibold">
            Order Summary
          </p>
          {items.map((item, i) => (
            <div key={i} className="flex justify-between text-sm mb-2">
              <span className="text-ink-secondary">
                {item.description || 'Photo item'} × {item.quantity}
              </span>
              <span className="tabular font-medium text-ink">
                {fmt(item.quantity * item.unitPrice)}
              </span>
            </div>
          ))}
          <Divider />
          <div className="flex justify-between text-sm text-ink-secondary mt-2">
            <span>Subtotal</span>
            <span className="tabular">{fmt(subtotal)}</span>
          </div>
          {method === "delivery" && fee > 0 && (
            <div className="flex justify-between text-sm text-ink-secondary mt-1">
              <span>Delivery fee</span>
              <span className="tabular">{fmt(fee)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-ink mt-2">
            <span>Total</span>
            <span className="tabular text-lg">{fmt(total)}</span>
          </div>
        </Card>
        <Btn
          full
          disabled={
            (method === "delivery" && !address.trim()) ||
            !Number.isFinite(fee) ||
            fee < 0
          }
          onClick={() =>
            onConfirm(method, address, method === "pickup" ? 0 : fee)
          }
        >
          Create Order
        </Btn>
      </div>
    </div>
  );
}
