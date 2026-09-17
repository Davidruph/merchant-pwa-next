"use client";
import { useRef, useState } from "react";
import { toKobo, customerSchema, itemSchema } from "@/lib/domain/schemas";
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
function MoneyInput({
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
    <div className="flex flex-col pb-28">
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
                  ? "Simulated payment"
                  : "Payment confirmed"
                : "Awaiting payment"}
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
                    {item.description}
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
          ) && (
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

export function NewOrderItems({
  customer,
  initialItems = [],
  onNext,
  onBack
}: {
  customer: Customer;
  initialItems?: OrderItem[];
  onNext: (items: OrderItem[]) => void;
  onBack: () => void;
}) {
  const [items, setItems] = useState<(OrderItem & { key: number })[]>(() =>
    (initialItems.length
      ? initialItems
      : [{ description: "", quantity: 1, unitPrice: 0 }]
    ).map((item, key) => ({ ...item, key }))
  );
  const nextKey = useRef(Math.max(1, initialItems.length));
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);

  const addItem = () => {
    const key = nextKey.current++;
    setItems((prev) => [
      ...prev,
      { key, description: "", quantity: 1, unitPrice: 0 }
    ]);
  };
  const updateItem = (
    index: number,
    field: keyof OrderItem,
    value: string | number
  ) =>
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  const removeItem = (index: number) =>
    setItems((prev) => prev.filter((_, i) => i !== index));

  return (
    <div className="flex flex-col pb-10">
      <TopBar
        title="New Order"
        onBack={onBack}
        action={<span className="text-xs text-ink-secondary">Step 2 of 3</span>}
      />
      <div className="px-4 py-3">
        <div className="flex items-center gap-3 mb-4 p-3 bg-primary-soft rounded-xl">
          <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-sm font-bold">
            {customer.name.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-ink text-sm">{customer.name}</p>
            <p className="text-xs text-ink-secondary">{customer.phone}</p>
          </div>
        </div>
        <p className="text-sm font-medium text-ink mb-3">Order items</p>
        <div className="flex flex-col gap-3 mb-3">
          {items.map((item, i) => (
            <div
              key={item.key}
              className="bg-surface border border-border rounded-2xl p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-ink-secondary font-semibold uppercase tracking-wide">
                  Item {i + 1}
                </span>
                {items.length > 1 && (
                  <button
                    onClick={() => removeItem(i)}
                    className="text-danger text-xs"
                  >
                    <Icon.X />
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input
                  aria-label="Item description"
                  placeholder="e.g. Black chiffon gown"
                  value={item.description}
                  onChange={(e) => updateItem(i, "description", e.target.value)}
                  className="h-10 px-3 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
                <div className="flex gap-2">
                  <div className="flex flex-col gap-1 flex-1">
                    <label className="text-xs text-ink-secondary">Qty</label>
                    <input
                      type="number"
                      min="1"
                      max="10000"
                      step="1"
                      aria-label="Quantity"
                      placeholder="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(i, "quantity", Number(e.target.value))
                      }
                      className="h-10 px-3 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary tabular"
                    />
                  </div>
                  <div className="flex flex-col gap-1 flex-[2]">
                    <label className="text-xs text-ink-secondary">
                      Unit price (₦)
                    </label>
                    <MoneyInput
                      label="Unit price in naira"
                      value={item.unitPrice}
                      onChange={(value) => updateItem(i, "unitPrice", value)}
                    />
                  </div>
                </div>
                {!itemSchema.safeParse({
                  description: item.description,
                  quantity: item.quantity,
                  unit_price_kobo: item.unitPrice
                }).success &&
                  (item.description ||
                    item.quantity !== 1 ||
                    item.unitPrice !== 0) && (
                    <p className="text-xs text-danger">
                      Enter a description, a whole quantity from 1–10,000, and a
                      valid price.
                    </p>
                  )}
                {item.description && item.unitPrice > 0 && (
                  <p className="text-xs text-right text-ink-secondary tabular">
                    = {fmt(item.quantity * item.unitPrice)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
        <button
          disabled={items.length >= 100}
          onClick={addItem}
          className="w-full h-11 border border-dashed border-border rounded-2xl text-sm text-primary font-medium flex items-center justify-center gap-2 mb-4"
        >
          <Icon.Plus /> Add another item
        </button>
        {subtotal > 0 && (
          <div className="flex items-center justify-between py-3 border-t border-border mb-4">
            <span className="text-sm font-medium text-ink">Subtotal</span>
            <span className="tabular font-bold text-ink">{fmt(subtotal)}</span>
          </div>
        )}
        <Btn
          full
          onClick={() => onNext(items)}
          disabled={
            !items.every(
              (i) =>
                i.description.trim() &&
                Number.isInteger(i.quantity) &&
                i.quantity > 0 &&
                Number.isInteger(i.unitPrice) &&
                i.unitPrice >= 0
            )
          }
        >
          Continue to Fulfilment
        </Btn>
      </div>
    </div>
  );
}

export function NewOrderFulfilment({
  items,
  onConfirm,
  onBack
}: {
  customer: Customer;
  items: OrderItem[];
  onConfirm: (
    method: "delivery" | "pickup",
    address: string,
    fee: number
  ) => void;
  onBack: () => void;
}) {
  const [method, setMethod] = useState<"delivery" | "pickup">("delivery");
  const [address, setAddress] = useState("");
  const [fee, setFee] = useState(0);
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
          <p className="text-sm font-medium text-ink mb-2">Fulfilment method</p>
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
                {item.description} × {item.quantity}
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
