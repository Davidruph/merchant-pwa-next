"use client";
import Link from "next/link";
import { ToastPortal } from "./ToastProvider";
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
type MessageProps = {
  children: React.ReactNode;
  error?: boolean;
  autoDismiss?: boolean;
  inline?: boolean;
};
export function Message(props: MessageProps) {
  // A changed text message is a new notification, even after the previous one closed.
  return <MessageContent key={`${props.error}:${typeof props.children === 'string' ? props.children : ''}`} {...props} />;
}
function MessageContent({ children, error = false, autoDismiss = false, inline = false }: MessageProps) {
  const toast = !inline && (error || autoDismiss);
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!toast || !autoDismiss || error || hovered || focused || hidden) return;
    const timer = setTimeout(() => setHidden(true), 8_000);
    return () => clearTimeout(timer);
  }, [toast, autoDismiss, error, hovered, focused, hidden]);
  if (hidden) return null;
  const content = <div
    role={error ? "alert" : "status"}
    aria-atomic="true"
    onMouseEnter={() => setHovered(true)}
    onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    className={`flex items-start gap-3 rounded-xl p-3 text-sm ${toast ? "pointer-events-auto border border-border shadow-xl" : ""} ${error ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary"}`}
  >
    <div className="min-w-0 flex-1 break-words">{children}</div>
    {toast && <button type="button" aria-label={error ? "Dismiss error" : "Dismiss confirmation"} onClick={() => setHidden(true)} className="-my-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-current">×</button>}
  </div>;
  return toast ? <ToastPortal>{content}</ToastPortal> : content;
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
