"use client";
import Link from "./WorkspaceLink";
import { merchantUrl } from "@/lib/navigation";
import { useId } from "react";
import type { OrderStatus, PaymentStatus } from "@/lib/domain/types";
export const fmt = (kobo: number) =>
  !Number.isFinite(kobo) ? "—" : `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
export const fmtK = (kobo: number) => {
  const n = kobo / 100;
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₦${(n / 1_000).toFixed(0)}k`;
  return `₦${n.toFixed(0)}`;
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting Payment",
  processing: "Processing",
  ready: "Ready",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled"
};
export const PAY_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partially paid",
  pending: "Payment Sent",
  paid: "Paid",
  failed: "Payment Failed"
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const colors: Record<OrderStatus, string> = {
    awaiting_payment: "bg-warning-soft text-warning",
    processing: "bg-primary-soft text-primary",
    ready: "bg-primary-soft text-primary",
    out_for_delivery: "bg-primary-soft text-primary",
    delivered: "bg-success-soft text-success",
    cancelled: "bg-danger-soft text-danger"
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${colors[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PayBadge({ status }: { status: PaymentStatus }) {
  const colors: Record<PaymentStatus, string> = {
    unpaid: "bg-warning-soft text-warning",
    partial: "bg-warning-soft text-warning",
    pending: "bg-primary-soft text-primary",
    paid: "bg-success-soft text-success",
    failed: "bg-danger-soft text-danger"
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${colors[status]}`}
    >
      {PAY_LABEL[status]}
    </span>
  );
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

import { Icon } from "@/components/ui/icons";
export { Icon };

// ─── Layout components ────────────────────────────────────────────────────────

export function BottomNav({
  active,
  onNewOrder
}: {
  active: "home" | "orders" | "customers" | "more";
  onNewOrder: () => void;
}) {
  const tabs = [
    { id: "home" as const, label: "Home", Glyph: Icon.HomeLine },
    { id: "orders" as const, label: "Orders", Glyph: Icon.Box },
    { id: "customers" as const, label: "Customers", Glyph: Icon.People },
    { id: "more" as const, label: "More", Glyph: Icon.Dots }
  ];
  const tab = (t: (typeof tabs)[number]) => (
    <Link
      key={t.id}
      href={merchantUrl(t.id)}
      prefetch={true}
      aria-current={active === t.id ? "page" : undefined}
      className={`flex-1 flex flex-col items-center gap-1 pt-2.5 pb-2 text-xs font-medium ${active === t.id ? "text-primary" : "text-ink-secondary"}`}
    >
      <span className={`grid place-items-center h-8 w-14 rounded-full transition-colors ${active === t.id ? "bg-primary-soft" : ""}`}><t.Glyph /></span>
      {t.label}
    </Link>
  );
  return (
    <div className="fixed bottom-0 left-0 right-0 lg:hidden mx-auto z-50 border-t border-border bg-surface/90 backdrop-blur-xl">
      <div className="flex items-end max-w-xl mx-auto">
        {tabs.slice(0, 2).map(tab)}
        <div className="flex-shrink-0 px-2 flex flex-col items-center -mt-5 pb-2">
          <button
            aria-label="Create order"
            onClick={onNewOrder}
            className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lift ring-4 ring-canvas active:scale-95"
          >
            <Icon.Plus />
          </button>
          <span className="text-xs text-primary mt-1 font-semibold">New order</span>
        </div>
        {tabs.slice(2).map(tab)}
      </div>
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </div>
  );
}

export function TopBar({
  title,
  onBack,
  action
}: {
  title: string;
  onBack?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="sticky top-0 bg-canvas/85 backdrop-blur-xl z-40 flex items-center gap-3 px-4 min-h-14 py-2 border-b border-border">
      {onBack && (
        <button
          onClick={onBack}
          aria-label="Back"
          className="grid place-items-center h-10 w-10 -ml-2 rounded-xl text-ink-secondary hover:text-ink hover:bg-surface"
        >
          <Icon.Back />
        </button>
      )}
      <h1 data-screen-heading tabIndex={-1} className="flex-1 text-lg font-semibold text-ink">{title}</h1>
      {action}
    </div>
  );
}

export function Input({
  label,
  placeholder,
  value,
  onChange,
  type = "text",
  hint,
  error
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  hint?: string;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
      <input
        id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 px-4 rounded-xl border border-border bg-surface text-ink placeholder:text-ink-secondary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-base"
      />
      {error && <p id={`${id}-error`} className="text-danger text-sm">{error}</p>}
      {hint && <p className="text-xs text-ink-secondary">{hint}</p>}
    </div>
  );
}

export function Btn({
  children,
  onClick,
  variant = "primary",
  full = false,
  small = false,
  disabled = false
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "whatsapp";
  full?: boolean;
  small?: boolean;
  disabled?: boolean;
}) {
  const base = `inline-flex items-center justify-center gap-2 font-semibold rounded-xl active:scale-[0.98] disabled:opacity-50 ${full ? "w-full" : ""} ${small ? "h-9 px-4 text-sm" : "h-12 px-6 text-base"}`;
  const variants = {
    primary: "bg-primary text-white shadow-button hover:bg-primary-hover",
    secondary: "bg-primary-soft text-primary hover:bg-primary-soft/80",
    ghost: "bg-surface text-ink border border-border hover:border-ink-secondary/40",
    danger: "bg-danger-soft text-danger hover:bg-danger/10",
    whatsapp: "bg-[#25D366] text-white hover:bg-[#20b858]"
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${variants[variant]}`}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  onClick,
  className = "",
  style
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      onClick={onClick}
      style={style}
      className={`bg-surface rounded-2xl border border-border p-4 shadow-card ${onClick ? "cursor-pointer active:scale-[0.99] active:bg-canvas" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function Divider() {
  return <div className="h-px bg-border" />;
}

