import Link from 'next/link';
import { LEGAL_VERSION } from '@/lib/legal';
import { PrivacySettingsButton } from './PrivacyControls';
export default function LegalShell({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="max-w-3xl mx-auto px-5 py-8 sm:py-12"><header className="flex items-center justify-between gap-4"><Link href="/" className="brand"><span className="brand-symbol">k</span>Kanti.</Link><Link href="/login" className="text-sm text-primary font-semibold">Sign in ↗</Link></header><main className="legal-copy mt-12"><p className="text-sm text-ink-secondary">Last updated: 18 September 2026 · Version {LEGAL_VERSION}</p><h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mt-3 mb-6">{title}</h1>{children}</main><footer className="mt-12 border-t border-border pt-6 pb-40 text-sm flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/terms">Terms & conditions</Link><Link href="/privacy">Privacy notice</Link><PrivacySettingsButton/><p className="w-full text-xs text-ink-secondary">© {new Date().getFullYear()} Kanti. All rights reserved.</p></footer></div>;
}
