# Customer balances and credit sales

Apply `supabase/migrations/202609280001_customer_credit.sql` after all earlier migrations, then deploy the updated application. For a linked Supabase project use `supabase db push`, or run this entire SQL file in the Supabase SQL editor after verifying the earlier migrations are installed. The file runs in a transaction. It has been tested locally with PostgreSQL via PGlite; it has not been applied to a hosted database by this change.

The migration backfills received amounts from existing real, paid payment records. Existing orders, receipts and provider references remain intact. Test payments do not count as money received. Deploy the application with this migration: older app versions assume a single payment record per order and should not be used after partial payments start.

## Merchant workflow

- Create an order as usual. In Request Payment, enter the amount actually received by cash or direct transfer. The field defaults to the full outstanding amount, preserving the existing full-payment flow.
- A deposit leaves the order awaiting payment. An owner/admin can open **More → Sell on credit** in the order toolbar and choose **Approve fulfilment on credit**, optionally setting a due date. Preparation, pickup and delivery use the existing controls.
- Record subsequent payments from the same order, including after delivery. Final payment clears the balance without resetting fulfilment.
- Customers → **Owing money** or **Overdue** lists customers with balances across all their non-cancelled, real orders. Each customer shows their outstanding and overdue amounts. Orders has matching filters. Due dates use the Lagos calendar; a payment becomes overdue the day after its due date.
- Order details show each payment’s amount, method, confirmation date and recorder. Receipts and customer links show amounts received and outstanding. Analytics counts each receipt on the date received and subtracts deposits from uncollected order value.

## Payment compatibility and boundaries

Paystack collects the remaining balance, with existing fee sharing applied to that amount. Existing checkouts retain their original amount and fees. Once an online checkout exists, cash/transfer collection is blocked to prevent duplicate collection. Test checkout cannot be mixed with a real deposit. Small balances below online fee requirements can be collected manually before an online checkout is reserved.

Only owners/admins can record money or approve credit; staff retain the existing fulfilment permissions. Writes lock the order and validate its revision. Manual receipts use idempotency keys, reject overpayments, and keep an audit trail. Customer links expose no customer contact details or internal receipt notes.

Orders with deposits cannot be edited. Cancellation is blocked while a deposit or approved credit balance remains unresolved, so debt is not silently erased. Refunds, write-offs, backdated receipts, and automated reminders are not included. Full-payment and existing paid-order cancellation rules otherwise remain unchanged.

## Money owed and opening debts

Apply `supabase/migrations/202609290001_opening_debts.sql` after the customer-credit migration and before deploying the Money owed screens. This adds opening-debt records and an all-time balance summary. It has not been applied to a hosted database by this change.

Dashboard quick actions include **New order**, **Add a debt**, **Record a payment**, and **Money owed**. Money owed is also available in the sidebar and More. It combines outstanding normal orders and opening debts, with customer search, overdue filtering, and paginated customer/debt lists.

To bring in an old debt, select or add a customer, describe what the debt is for, and enter **only the amount still owed**, optionally adding a due date. Do not re-enter a sale already recorded in Kanti. The record is labelled Existing debt and needs no delivery steps. Earlier payments are deliberately not reconstructed or counted as receipts.

Opening debts do not inflate new-order counts, sales values, product rankings, or fulfilment statistics. Analytics' order-based follow-up amount excludes opening debts; the Money owed summary includes all outstanding real balances regardless of age. Money subsequently received on an opening debt is included in receipts/revenue on its confirmation date. Only owners/admins can add debts and confirm repayments; staff may view balances.

Choose a customer under Money owed, then **Record a payment** beside the specific sale or debt. The payment page defaults to **Record money received**; **Send payment link** is separate, and Paystack settings/fees appear under **Accept payment online**. A confirmation states how much was received and how much remains on that debt/order, with a link back to the customer balance. Payments across multiple debts must be recorded against each relevant debt; the app does not guess how to allocate a lump sum.
