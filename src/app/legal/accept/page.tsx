import { redirect } from "next/navigation";
import Link from "next/link";
import { session } from "@/lib/auth";
import { LEGAL_VERSION } from "@/lib/legal";
import AcceptTerms from "@/components/legal/AcceptTerms";
export const metadata = {
  title: "Before you continue · Kanti",
  robots: { index: false, follow: false }
};
export default async function LegalAcceptance() {
  const auth = await session();
  if (!auth) redirect("/login");
  const { data, error } = await auth.db
    .from("legal_acceptances")
    .select("version")
    .eq("user_id", auth.user.id)
    .eq("version", LEGAL_VERSION)
    .maybeSingle();
  if (data && !error) redirect("/");
  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <Link href="/" className="brand">
        <span className="brand-symbol">k</span>Kanti.
      </Link>
      <h1 className="mt-10 text-3xl font-semibold">Before you continue</h1>
      <p className="mt-3 text-ink-secondary">
        Take a moment to review how Kanti works and how your information is
        handled.
      </p>
      <AcceptTerms />
      <Link href="/terms" className="mt-6 inline-block text-sm text-primary">
        Read the terms first →
      </Link>
    </main>
  );
}
