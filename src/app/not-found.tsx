import Link from 'next/link';
export default function NotFound() { return <main className="max-w-[430px] mx-auto p-6 pt-20"><h1 className="text-2xl font-bold">This record isn’t available</h1><p className="my-4 text-ink-secondary">It may have been removed or belong to another business.</p><Link className="text-primary" href="/dashboard">Back to your business</Link></main>; }
