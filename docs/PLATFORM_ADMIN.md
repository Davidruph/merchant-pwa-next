# Kanti platform admin

The internal dashboard is at `/admin`. It is separate from merchant owner/admin roles and cannot modify merchants, order/payment status, bank destinations or fee policies. Provider calls are GET-only. It writes only access audit records and provider observations.

## Enable access

1. Apply `supabase/migrations/202609230003_platform_admin.sql`, followed by `supabase/migrations/202609230004_activity_pagination.sql`, after the existing migrations, including manual payments and fee sharing.
2. Ensure Supabase TOTP MFA enrollment and verification are enabled. The app uses an authenticator app, not another email code, for the second factor.
3. Sign in to Kanti normally. Locate your own user UUID in Supabase Authentication → Users and verify the account belongs to you.
4. In the trusted Supabase SQL Editor, explicitly grant that UUID access:

```sql
insert into public.platform_admins(user_id)
values ('YOUR-VERIFIED-USER-UUID'::uuid)
on conflict do nothing;
```

There is no automatic first-user promotion, email-domain grant, browser grant endpoint or merchant-role shortcut. Do not grant access to customer/merchant accounts by default.

5. Visit `/admin`. You will be redirected to `/admin/security` if your session has not completed MFA. Add the displayed setup key as a time-based Kanti account in your authenticator and enter its current code. Existing verified TOTP factors can be used. A fresh sign-in needs MFA again; an existing AAL2 session stays eligible.
6. The dashboard uses the existing server-only Paystack key and Supabase secret for provider checks. Server `PAYSTACK_MODE` must match the key. Test and live checkouts are labelled; only the matching environment can be checked.

Normal Kanti login keeps its existing merchant redirect. Open `/admin` after signing in. Platform admins do not need a merchant membership.

## What the dashboard shows

- Businesses: created businesses, owner UUID, member/order counts, receiving-account availability, live Paystack account configuration, and fee policy. Account configuration is not proof of Paystack regulatory approval. Users without a business are counted separately; they are not necessarily abandoned onboarding sessions.
- Payments: search business name/UUID, order UUID, `ORD-0001` or exact Paystack reference; 25 records per page. Includes manual payments and clearly labelled test transactions.
- Reconciliation: checkouts pending longer than 15 minutes, mismatched provider records, successful provider payments that remain unconfirmed in Kanti, and known refund/dispute records. Pending age alone is not evidence of a failed payment.
- Activity: 10 records per page, with collapsed details and navigation above/below the list. A snapshot keeps new entries from shifting records between pages; **Show latest activity** starts a fresh snapshot. Search resets the page and snapshot. Includes an audit of platform views/searches and provider inspections with admin UUID and server timestamp. Searches may contain business identifiers; restrict audit access accordingly.

Click **Compare with Paystack** for a live provider observation. The action checks reference, environment, amount/currency, and successful-payment fee validity; it reads refunds/disputes for that transaction. It does not call Kanti's payment-completion RPC or change financial state. Reconcile webhook errors, refunds and account actions through Paystack/your operational tools.

Refund/dispute totals are snapshots, not a background sync. A failed lookup, malformed data or a full 100-record response is marked unknown/incomplete, not zero. Previously known evidence is retained if a later lookup fails, and the dashboard labels it as potentially older. Only processed refunds contribute to the known refunded amount; all returned refund/dispute records flag the payment for review, including pending refunds or resolved disputes. Provider errors do not mark a payment failed.

Gross Kanti fees count confirmed live checkouts only. Fees associated with refund/dispute orders are shown separately for review. The dashboard does not claim net profit, returned platform fees or bank settlement. Reconcile those against provider statements. Existing merchant analytics are not changed by admin observations.

## Security and operations

Database RPCs check both the explicit admin grant and the signed session's `aal2` claim. No extra cross-tenant grants are added to merchant tables. Customer contact details, payer emails, full bank numbers and checkout authorization URLs are omitted from admin projections. Admin pages/API use private no-store caching and no-referrer; public analytics and the offline cache exclude them.

Admin actions require authentication, MFA and same-origin POST, use bounded request bodies and a database rate limit. Provider observations use a service-only RPC that rechecks the actor's admin membership after the read. Privileged keys never go to the browser. Audit rows have no app-accessible edit/delete API.

To revoke access immediately for future server/database requests:

```sql
delete from public.platform_admins where user_id='USER-UUID'::uuid;
```

Already displayed data cannot be recalled. Revoke sessions through Supabase if an account/device is compromised. For a lost authenticator, revoke the admin grant first, verify the person's identity through your operational recovery process, reset MFA through Supabase's trusted admin tooling, then regrant access. Do not add an email-only MFA bypass.

Never post setup secrets, OTPs or privileged keys in support chats. If enrollment was interrupted, remove unused unverified factors through trusted Supabase account administration before retrying if the factor limit is reached.

No hosted migration, admin grant or production payment was performed by this implementation.

References: [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa), [Paystack refunds](https://paystack.com/docs/api/refund/), [Paystack disputes](https://paystack.com/docs/api/dispute/).

## Support inbox

Apply `202609230005_support.sql` and use the **Support** tab to review merchant reports. Admins can reply and set Open, In progress or Resolved; these actions are audited and require MFA. Business and payment records remain read-only. See [Business support](SUPPORT.md) for the reporting flow, access rules and limits.


## Subaccount verification

Open **Pending verification** from `/admin`, then select **Check verification status**.
The MFA-protected view checks each merchant’s currently saved settlement account in
batches, using GET-only Paystack requests. Pending and unknown results appear first;
verified results can be shown with the checkbox. Search by business name, ID or
subaccount code. Counts cover only completed checks until the scan finishes.

The server uses the configured `PAYSTACK_MODE` and matching key; test results do not
represent live payout readiness. Provider failures, missing fields and account or
environment mismatches are unknown, never verified. Full bank account numbers are
not sent to the browser. Refresh after verifying accounts in Paystack. This feature
does not approve subaccounts or change payments. No new database migration is needed.
Older accounts replaced in Kanti must be reviewed in Paystack directly.
