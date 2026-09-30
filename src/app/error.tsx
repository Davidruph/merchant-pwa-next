'use client';
export default function ErrorPage({ retry }: { retry: () => void }) {
  return <main className="max-w-[430px] mx-auto p-6 pt-20"><h1 className="text-2xl font-bold">We couldn’t load this page</h1><p className="my-4 text-ink-secondary">Please try again. If the problem continues, contact Kanti support.</p><button onClick={retry} className="bg-primary text-white rounded-xl px-6 py-3">Try again</button></main>;
}
