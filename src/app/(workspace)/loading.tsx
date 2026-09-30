export default function WorkspaceLoading() {
  return (
    <main aria-busy="true" className="max-w-4xl mx-auto p-4 pt-12 space-y-4">
      <p role="status" className="text-sm text-ink-secondary">Loading your workspace…</p>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-8 w-40 bg-border rounded-xl" />
        {[0, 1, 2].map(i => <div key={i} className="h-28 bg-surface border border-border rounded-2xl" />)}
      </div>
    </main>
  );
}
