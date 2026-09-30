import { z } from "zod";
import { requireMerchant } from "@/lib/auth";
import {
  enforcePaymentLimit,
  paystack,
  paymentAdmin,
  paymentMode,
  paymentConfigured,
  readBody,
  json,
  sameOrigin
} from "@/lib/paystack/server";
export const runtime = "nodejs";
const schema = z.object({
  bank_code: z.string().regex(/^\d{3,10}$/),
  account_number: z.string().regex(/^\d{10}$/),
  confirm_name: z.string().max(160).optional()
});
export async function GET() {
  const { db, businessId, member } = await requireMerchant();
  if (member.role !== "owner")
    return json({ error: "Only the business owner can manage the settlement account." }, 403);
  if (!paymentConfigured())
    return json({ error: "Payment setup is not configured yet." }, 503);
  try {
    await enforcePaymentLimit(`banks:${businessId}`,15);
    const [banks, saved] = await Promise.all([
      paystack<{ name: string; code: string }[]>(
        "/bank?country=nigeria&currency=NGN&perPage=100"
      ),
      db
        .from("paystack_accounts")
        .select("bank_code,account_number,account_name")
        .eq("business_id", businessId)
        .eq("mode", paymentMode())
        .maybeSingle()
    ]);
    if (saved.error)
      throw new Error("Online payments are temporarily unavailable. Please contact support.");
    return json({
      banks: banks.map(({ name, code }) => ({ name, code })),
      account: saved.data,
      mode: paymentMode()
    });
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error ? error.message : "Could not load bank setup."
      },
      503
    );
  }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Invalid origin." }, 403);
  const { db, businessId, member, user } = await requireMerchant();
  if (member.role !== "owner")
    return json({ error: "Only the business owner can manage the settlement account." }, 403);
  try {
    await enforcePaymentLimit(`bank:${businessId}`,6);
    const input = schema.parse(JSON.parse(await readBody(request)));
    const account = await paystack<{
      account_name: string;
      account_number: string;
    }>(
      `/bank/resolve?account_number=${input.account_number}&bank_code=${input.bank_code}`
    );
    if (
      !account.account_name ||
      account.account_number !== input.account_number
    )
      throw new Error("Bank account could not be verified.");
    if (!input.confirm_name)
      return json({ account_name: account.account_name });
    if (input.confirm_name !== account.account_name)
      throw new Error("Account name changed. Verify again.");
    const admin = paymentAdmin();
    const previous = await admin
      .from("paystack_accounts")
      .select("*")
      .eq("business_id", businessId)
      .eq("mode", paymentMode())
      .maybeSingle();
    if (previous.error) throw new Error("Could not load payment setup.");
    if (
      previous.data?.bank_code === input.bank_code &&
      previous.data.account_number === input.account_number
    )
      return json({ ok: true, account_name: account.account_name });
    const business = await db
      .from("businesses")
      .select("name,phone")
      .eq("id", businessId)
      .single();
    if (business.error) throw new Error("Business unavailable.");
    const subaccount = await paystack<{
      subaccount_code: string;
      account_number: string;
    }>("/subaccount", {
      business_name: business.data.name,
      settlement_bank: input.bank_code,
      account_number: input.account_number,
      percentage_charge: 0,
      primary_contact_email: user.email,
      primary_contact_phone: business.data.phone,
      description: `Kanti ${businessId}`
    });
    if (
      !/^ACCT_[a-zA-Z0-9]+$/.test(subaccount.subaccount_code) ||
      subaccount.account_number !== input.account_number
    )
      throw new Error("Unexpected bank setup response.");
    const saved = await admin.rpc("save_paystack_account", {
        bid: businessId,
        actor: user.id,
        payment_mode: paymentMode(),
        account: {
          subaccount_code: subaccount.subaccount_code,
          bank_code: input.bank_code,
          account_number: input.account_number,
          account_name: account.account_name
        }
    });
    if (saved.error)
      throw new Error(
        "Payment provider created the account but Kanti could not save it. Contact support before retrying."
      );
    return json({ ok: true, account_name: account.account_name });
  } catch (error) {
    return json(
      {
        error:
          error instanceof z.ZodError
            ? "Check the bank and account number."
            : error instanceof Error
              ? error.message
              : "Could not save payment setup."
      },
      400
    );
  }
}
