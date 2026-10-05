const tones: Record<string, string> = {
  delivered: 'bg-success-soft text-emerald-800',
  completed: 'bg-success-soft text-emerald-800',
  imported: 'bg-success-soft text-emerald-800',
  verified: 'bg-success-soft text-emerald-800',
  active: 'bg-success-soft text-emerald-800',
  assigned: 'bg-primary-soft text-primary',
  out_for_delivery: 'bg-primary-soft text-primary',
  processing: 'bg-primary-soft text-primary',
  uploaded: 'bg-primary-soft text-primary',
  queued: 'bg-warning-soft text-amber-800',
  pending: 'bg-warning-soft text-amber-800',
  awaiting_review: 'bg-warning-soft text-amber-800',
  pending_verification: 'bg-warning-soft text-amber-800',
  completed_with_errors: 'bg-warning-soft text-amber-800',
  rescheduled: 'bg-warning-soft text-amber-800',
  returned: 'bg-warning-soft text-amber-800',
  amount_mismatch: 'bg-warning-soft text-amber-800',
  failed: 'bg-danger-soft text-danger',
  cancelled: 'bg-danger-soft text-danger',
};

export default function StatusBadge({status, label}: {status: string; label?: string}) {
  const readable = status.replaceAll('_', ' ');
  return <span className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-4 ${tones[status] ?? 'bg-canvas text-ink-secondary'}`}>
    {label ?? readable.charAt(0).toUpperCase() + readable.slice(1)}
  </span>;
}
