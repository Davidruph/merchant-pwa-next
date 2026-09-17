export default function Loading() {
  return <main aria-label="Loading" aria-busy="true" className="max-w-[430px] mx-auto p-4 pt-12 space-y-4"><div className="h-8 w-40 bg-border rounded-xl animate-pulse"/>{[0,1,2].map(i => <div key={i} className="h-28 bg-surface border border-border rounded-2xl animate-pulse"/>)}</main>;
}
