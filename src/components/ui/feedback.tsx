'use client';
import Link from 'next/link';
export function EmptyState({ title, description, href, action }: { title: string; description: string; href?: string; action?: string }) {
  return <div className="rounded-2xl border border-border bg-surface p-8 text-center"><h2 className="font-semibold text-lg">{title}</h2><p className="text-sm text-ink-secondary my-3">{description}</p>{href && <Link href={href} className="inline-block bg-primary text-white rounded-xl px-5 py-3 font-semibold">{action}</Link>}</div>;
}
export function Message({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <p role={error ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm ${error ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'}`}>{children}</p>;
}
export const inputClass = 'w-full h-12 px-4 rounded-xl border border-border bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-primary/30';
export const buttonClass = 'inline-flex items-center justify-center h-12 px-5 rounded-xl bg-primary text-white font-semibold disabled:opacity-50';
export function Field({ label, error, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = props.id ?? props.name;
  return <div className="space-y-1.5"><label htmlFor={id} className="block text-sm font-medium">{label}</label><input {...props} id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className={inputClass}/>{error && <p id={`${id}-error`} className="text-danger text-sm">{error}</p>}</div>;
}
