import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { LEGAL_VERSION } from "./legal";
import { configured } from "./supabase/config";
export const session = cache(async () => {
  if (!configured()) return null;
  const db = await createClient();
  // Verify the JWT signature, rather than fetching the user record on every view.
  // Membership is still queried for each server request and enforced by RLS.
  const { data, error } = await db.auth.getClaims();
  const { data: sessionData } = await db.auth.getSession();

  const accessToken = sessionData.session?.access_token;

  const tokenPayload = accessToken
    ? JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString())
    : null;

  console.log("[JWT COMPARISON]", {
    serverTime: new Date().toISOString(),
    claimsSubject: data?.claims?.sub,
    tokenSubject: tokenPayload?.sub,
    claimsIssuedAt: data?.claims?.iat,
    tokenIssuedAt: tokenPayload?.iat,
    tokenIssuedAtUTC: tokenPayload?.iat
      ? new Date(tokenPayload.iat * 1000).toISOString()
      : null
  });
  const now = Math.floor(Date.now() / 1000);
  const issuedAt = Number(data?.claims?.iat);

  console.log("[PRODUCTION JWT CLOCK CHECK]", {
    serverTime: new Date(now * 1000).toISOString(),
    jwtIssuedAt: issuedAt ? new Date(issuedAt * 1000).toISOString() : null,
    secondsAhead: issuedAt ? issuedAt - now : null,
    claimsError: error?.message
  });

  if (error || !data?.claims?.sub) return null;
  const user = {
    id: data.claims.sub,
    email: data.claims.email as string | undefined
  };
  return { db, user };
});
export const requireUser = cache(async () => {
  const auth = await session();
  if (!auth) redirect("/login");
  const acceptance = await auth.db
    .from("legal_acceptances")
    .select("version")
    .eq("user_id", auth.user.id)
    .eq("version", LEGAL_VERSION)
    .maybeSingle();
  if (acceptance.error || !acceptance.data) redirect("/legal/accept");
  return auth;
});
export const membership = cache(async () => {
  const { db, user } = await requireUser();
  const selected = (await cookies()).get("merchant-business")?.value;
  const query = () =>
    db
      .from("business_members")
      .select("business_id, role, delivery_active, businesses(*)")
      .eq("user_id", user.id);
  if (selected && /^[0-9a-f-]{36}$/i.test(selected)) {
    const preferred = await query().eq("business_id", selected).maybeSingle();
    if (preferred.error) throw new Error("Unable to load your business.");
    if (preferred.data) return preferred.data;
  }
  const { data, error } = await query()
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Unable to load your business. Please try again.");
  return data;
});
export const requireMerchant = cache(async () => {
  const auth = await requireUser();
  const member = await membership();
  if (!member) redirect("/onboarding");
  return { ...auth, member, businessId: member.business_id as string };
});
