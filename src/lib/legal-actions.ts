"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { session } from "./auth";
import { LEGAL_VERSION } from "./legal";
export async function acceptLegalTerms(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = z
    .object({
      version: z.literal(LEGAL_VERSION),
      terms: z.literal(true),
      privacy: z.literal(true)
    })
    .safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error:
        "Please accept the current terms and acknowledge the privacy notice."
    };
  const auth = await session();
  if (!auth)
    return { ok: false, error: "Your session expired. Please sign in again." };

  const { error: probeError } = await auth.db
    .from("legal_acceptances")
    .select("id")
    .limit(1);

  console.log("[POSTGREST PROBE]", {
    time: new Date().toISOString(),
    code: probeError?.code,
    message: probeError?.message
  });

  const { error } = await auth.db.from("legal_acceptances").insert({
    user_id: auth.user.id,
    version: LEGAL_VERSION
  });

  if (error) {
    console.log("Legal acceptance DB error:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint
    });

    console.error("Legal acceptance DB error:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint
    });

    if (error.code !== "23505") {
      return {
        ok: false,
        error: "We couldn’t save your acceptance. Please try again."
      };
    }
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
