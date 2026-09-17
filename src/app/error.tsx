'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="max-w-[430px] mx-auto p-6 pt-20"><h1 className="text-2xl font-bold">We couldn’t load this page</h1><p className="my-4 text-ink-secondary">Check your connection and try again. If this is a new installation, finish the Supabase setup in the README.</p><button onClick={reset} className="bg-primary text-white rounded-xl px-6 py-3">Try again</button></main>;
}
