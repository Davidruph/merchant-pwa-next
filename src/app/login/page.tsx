import { redirect } from "next/navigation";
import { session } from "@/lib/auth";
import { configured } from "@/lib/supabase/config";
import LoginForm from "@/components/auth/LoginForm";
export const metadata = { robots: { index: false, follow: false } };
export default async function Login({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await session()) redirect("/");
  const params = await searchParams;
  return (
    <LoginForm
      enabled={configured()}
      google={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"}
      oauthError={Boolean(params.error)}
    />
  );
}
