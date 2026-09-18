import { loadMerchant } from "@/lib/data";
import MerchantApp from "@/components/MerchantApp";
export default async function Merchant({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const data = await loadMerchant(await searchParams);
  return <MerchantApp data={data} />;
}
