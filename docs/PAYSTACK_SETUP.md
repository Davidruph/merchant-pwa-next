# Paystack integration setup

## Agreed payment model

- Kanti earns **₦50 (5,000 kobo)** per successful transaction.
- The merchant subaccount bears Paystack’s processing fee (`bearer: subaccount`).
- The customer pays the saved order total; Kanti adds no checkout surcharge.
- The merchant receives the remainder through Paystack’s settlement process. A successful payment does not mean the bank settlement has already occurred.
- Start in test mode. Test payments never count as live revenue.

## Environment

Add server environment variables locally and in Vercel:

```dotenv
PAYSTACK_SECRET_KEY=sk_test_REPLACE_LOCALLY
SUPABASE_SECRET_KEY=sb_secret_REPLACE_LOCALLY
PAYSTACK_MODE=test
APP_URL=https://merchant-plum.vercel.app
```

Use `APP_URL=http://localhost:3000` for local development. Local configuration has been set to that origin and test mode. Never expose either secret with a `NEXT_PUBLIC_` prefix, commit them, or paste them into chat. The secret key is used only by server payment endpoints for bank setup and verified payment recording; browser clients retain their existing publishable key and RLS restrictions.

The Paystack key prefix must match PAYSTACK_MODE. Invalid/missing configuration disables online checkout; direct transfer and cash order links remain available. A Paystack public key is not needed for this server-initialized hosted checkout flow.

## Database migration

Apply `supabase/migrations/202609220001_paystack.sql` and then `supabase/migrations/202609220002_retire_legacy_payments.sql` after the existing ten migrations. This session has not applied it to your hosted Supabase database.

It adds:

- Owner-readable, server-writable merchant payment accounts, separated by test/live mode.
- Private checkout records with references, payer email, fixed fee, provider fees and payment state.
- Service-only reservation/completion functions.
- Idempotent confirmation, amount/currency/environment checks and unique provider transaction IDs.
- Guards against cancelling or editing an order with a Paystack checkout, or replacing provider payment state through the old simulation function.
- Test/live separation in revenue reports.

Business deletion is blocked when Paystack checkout records exist, preserving payment evidence. Financial archival/deletion and refund workflows require a separate implementation.

## Paystack dashboard configuration

Set your **test webhook URL** to:

```text
https://merchant-plum.vercel.app/api/paystack/webhook
```

The application supplies its callback URL when creating each checkout:

```text
https://merchant-plum.vercel.app/pay/return
```

The webhook authenticates the raw request with Paystack’s HMAC-SHA512 signature using the secret key. It then independently verifies the transaction before applying it. There is no separate webhook secret for this implementation.

Localhost cannot receive Paystack webhook deliveries directly. Use the deployed test environment, or a HTTPS development tunnel with APP_URL and dashboard settings updated together. A local browser callback can still verify a payment when reachable by that browser.

## Merchant and customer flow

1. Merchant opens **More → Business Settings → Payment settlement account**.
2. Selects the bank and enters the account number.
3. Verifies the returned account name, then explicitly confirms it.
4. Kanti creates the Paystack collection subaccount and stores its code for this business/environment.
5. Merchant creates a new order and opens its payment screen.
6. **Create customer payment link** produces an order link that can be copied or opened in WhatsApp for sending.
7. Customer opens that link, enters their email and continues to Paystack checkout.
8. Kanti derives amount, merchant destination and fee on the server; none can be chosen by the customer.
9. A verified webhook or browser return marks the order paid and ready for preparation exactly once.
10. The merchant can use **Check payment status** to reconcile a pending payment manually.

Existing orders from the retired payment flow cannot be converted to Paystack. Create a new order to test the new flow. Historical records remain intact and non-live amounts stay excluded from revenue. The old payment RPC, server action and UI are removed, and the obsolete bank table is inaccessible to app roles.

The optional profile bank field has been removed. Only the verified Paystack settlement account is used. Its bank details can only be read or changed by the business owner. The database rechecks ownership and records a masked audit entry when saving a verified account. A newly confirmed settlement account affects future checkouts; pending checkouts retain their original destination.

## Checks completed and limits

Local tests cover signed/tampered webhook bodies, checkout URL restrictions, payment mismatches, database permissions, duplicate completion, locks and test-revenue exclusion. UI tests use mocked API transport; hosted Paystack checkout and settlement still need an end-to-end test after credentials/migrations/dashboard settings are ready. A read-only Paystack bank-list request successfully authenticated with the local test key during implementation.

This release does not implement refunds, dispute management, automatic bank-settlement reconciliation or scheduled polling of abandoned pending payments. The Paystack dashboard remains the source for settlement/refund/dispute operations.

Checkout creation uses a stable reference and a short initialization lock to avoid concurrent duplicate requests. If Paystack accepts initialization but the response or local save is lost, the order remains locked for review; Kanti does not blindly create another payable reference. Provider rejection of an invalid fee split also leaves the request locked. Resolve these cases using the stored reference and Paystack dashboard before issuing a replacement order. A complete automatic recovery/reissue workflow is still required before broad production rollout.

Orders must exceed ₦50, and the remaining amount must cover Paystack’s fee. Paystack enforces its own minimums and fee-split rules. The app records actual returned provider fees rather than hardcoding Paystack pricing.

## Changing domains or going live

For a domain change, update APP_URL and Paystack’s webhook URL, then redeploy. Newly created checkouts use the new callback origin. Preserve redirects/reachability for old links and callbacks during the transition.

Before live use, confirm Paystack has enabled your account and approved the multi-merchant model. Test payment success/failure, bank setup, duplicate webhooks and the actual destination/fee split. Live mode requires HTTPS, `PAYSTACK_MODE=live`, a matching live secret, and separate live merchant subaccounts. Use fresh orders; do not relabel test payments as real payments. Verify real settlement with a small live transaction before general release.

## References

- [Split payments](https://paystack.com/docs/payments/split-payments/)
- [Transaction API](https://paystack.com/docs/api/transaction/)
- [Subaccount API](https://paystack.com/docs/api/subaccount/)
- [Webhook verification](https://paystack.com/docs/payments/webhooks/)

## Additional safeguards

Database-backed limits cover bank resolution, checkout initialization and public verification. Unknown references cannot populate rate-limit records. Recorded paid confirmations avoid redundant provider calls. Payment links suppress referrers and caching. Global headers prevent framing and MIME sniffing, restrict object embedding and constrain the base URL. These are targeted safeguards, not a complete independent security audit.

## Direct transfers and cash

Apply `supabase/migrations/202609230001_manual_payments.sql` after the two payment migrations above, before deploying this version.

- In Business Settings, the owner can publish a **Direct bank transfers** receiving account independently of the Paystack settlement account. These owner-entered details are not bank-verified. The owner can hide them by switching off publication and saving.
- Unexpired customer order links show the published account, amount and order reference while the order is unpaid and has no payment request. Cash is arranged directly with the merchant. Customers cannot mark themselves paid or upload evidence that marks an order paid.
- Owners and admins use **Record a payment received** on an order's payment screen. They must check the bank account or cash, select a method, and confirm the full amount. Staff cannot confirm receipt. Actor, timestamp, method, amount and optional reference are recorded in the activity audit.
- Manual collection incurs **no Kanti transaction fee**. Banks may still charge fees. It works without Paystack configuration. Confirmations update receipts, order status and gross revenue; test payments remain excluded.
- Paystack remains optional. Standard local estimates use 1.5% plus ₦100 (waived below ₦2,500), capped at ₦2,000, plus Kanti's ₦50. A ₦3,000 order estimates ₦2,805 settlement. Actual provider fees are displayed once verified and may differ by method. Source: https://paystack.com/pricing
- An existing Paystack checkout or other payment request blocks manual confirmation; confirmation and checkout reservation lock the same order row. Do not accept a second payment or create a replacement order to bypass reconciliation. If a customer transfers after starting online checkout, investigate both payment records before resolving it. Automated refunds, switching an active checkout to manual collection and reconciliation tools are not included.
- A subscription remains a future pricing experiment; no subscription billing has been introduced.

Receiving details are deliberately shared with holders of valid order links. Keep order links private. Receiving-account changes are owner-only, with masked bank digits in the audit. The former optional onboarding account field remains retired.

## Owner-controlled online fee sharing

Apply `supabase/migrations/202609230002_fee_sharing.sql` after the manual-payments migration, before deploying this version. The migration preserves existing checkouts as merchant-pays and removes the old reservation signature that did not require an accepted quote.

Business Settings now offers merchant pays (the default), 50/50 sharing, or customer covers estimated fees. Only owners can save this policy; database checks and audit events enforce this. Customer contributions cover the estimated combined processing and ₦50 Kanti fees, grossed up in integer kobo for the higher checkout amount, including the ₦2,500 threshold and ₦2,000 processing cap.

For a ₦3,000 local order with 50/50 sharing: customer contributes ₦98.24, pays ₦3,098.24, estimated Paystack fee is ₦146.47, Kanti receives ₦50, and merchant settlement is ₦2,901.77. Provider fees may differ by method. The customer contribution is fixed at acceptance; actual provider-fee differences affect merchant settlement. Do not additionally enable Paystack's automatic customer-fee markup: that would conflict with Kanti's agreed total and amount verification.

Customers see order value, their fee contribution and total, and must explicitly accept before checkout. The server compares the accepted amount, fee, order value, policy and order revision against a database-calculated quote while holding order/policy locks. Changed quotes require fresh acceptance. The reserved checkout retains the fee policy, amounts and acceptance timestamp even if the owner changes settings later. This timestamp records acceptance by the bearer-link checkout, not authenticated identity verification.

Paystack initialization/verification use the gross amount. Payment requests retain the original order value for sales analytics; receipts show the customer contribution separately. Cash and direct-transfer confirmation remain fee-free in Kanti. Existing online checkout locks still apply.
