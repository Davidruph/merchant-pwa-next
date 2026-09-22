import { requirePlatformAdmin } from "@/lib/admin/auth";
import { paymentMode } from "@/lib/paystack/server";
import AdminDashboard from "@/components/admin/AdminDashboard";
import type { AdminTab, AdminData } from "@/lib/admin/types";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Platform admin · Kanti",
  robots: { index: false, follow: false }
};
export default async function AdminPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { db } = await requirePlatformAdmin();
  const params = await searchParams;
  const tab = (
    typeof params.tab === "string" &&
    ["businesses", "payments", "reconciliation", "activity"].includes(
      params.tab
    )
      ? params.tab
      : "businesses"
  ) as AdminTab;
  const term =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page =
    typeof params.page === "string" && /^\d{1,5}$/.test(params.page)
      ? Math.max(1, Math.min(10000, Number(params.page)))
      : 1;
  const snapshot =
    typeof params.snapshot === "string" && /^[0-9]{1,18}$/.test(params.snapshot)
      ? params.snapshot
      : null;
  const { data, error } = await db.rpc("platform_dashboard", {
    tab,
    term,
    page_number: page,
    snapshot_id: tab === "activity" ? snapshot : null
  });
  if (error)
    throw new Error(
      "Unable to load platform records. Check your admin access and try again."
    );
  return (
    <AdminDashboard
      data={data as AdminData}
      tab={tab}
      term={term}
      page={page}
      mode={paymentMode()}
    />
  );
}
