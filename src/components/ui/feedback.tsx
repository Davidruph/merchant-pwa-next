"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
export function EmptyState({
  title,
  description,
  href,
  action
}: {
  title: string;
  description: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-8 text-center">
      <h2 className="font-semibold text-lg">{title}</h2>
      <p className="text-sm text-ink-secondary my-3">{description}</p>
      {href && (
        <Link
          href={href}
          className="inline-block bg-primary text-white rounded-xl px-5 py-3 font-semibold"
        >
          {action}
        </Link>
      )}
    </div>
  );
}
export function Message({
  children,
  error = false,
  autoDismiss = false
}: {
  children: React.ReactNode;
  error?: boolean;
  autoDismiss?: boolean;
}) {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">(
    "visible"
  );
  useEffect(() => {
    if (!autoDismiss || error) return;
    const fade = setTimeout(() => setPhase("fading"), 60_000);
    const hide = setTimeout(() => setPhase("hidden"), 60_350);
    return () => {
      clearTimeout(fade);
      clearTimeout(hide);
    };
  }, [autoDismiss, error]);
  if (phase === "hidden" && autoDismiss && !error) return null;
  return (
    <div
      role={error ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl p-3 text-sm transition-opacity duration-300 motion-reduce:transition-none ${phase === "fading" && !error ? "opacity-0" : "opacity-100"} ${error ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary"}`}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {autoDismiss && !error && (
        <button
          type="button"
          aria-label="Dismiss confirmation"
          onClick={() => setPhase("hidden")}
          className="-my-2 -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-primary/10"
        >
          ×
        </button>
      )}
    </div>
  );
}
export const inputClass =
  "w-full h-12 px-4 rounded-xl border border-border bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-primary/30";
export const buttonClass =
  "inline-flex items-center justify-center h-12 px-5 rounded-xl bg-primary text-white font-semibold disabled:opacity-50";
export function Field({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={inputClass}
      />
      {error && (
        <p id={`${id}-error`} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
