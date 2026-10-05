# Database deployment

Apply all SQL files in `migrations/` in filename order to the fresh Supabase project. Each migration is transactional. They contain no sample business data.

1. `202609170001_foundation.sql`: tenant tables, indexes, constraints, read policies, membership helpers.
2. `202609170002_transactions.sql`: onboarding, settings, customers, order totals/status transitions, expenses, invitations, simulated payments.
3. `202609170003_read_models.sql`: customer summaries and timezone-aware dashboard aggregates.
4. `202609170004_public_order_links.sql`: expiring customer status links and a minimal anonymous projection.
5. `202609170005_business_deletion.sql`: atomic owner-confirmed business deletion.
6. `202609180001_business_accounts.sql`: optional bank account numbers with manager-only access and updated onboarding/settings transactions.
7. `202609180002_business_analytics.sql`: payment completion timestamps and tenant-scoped, timezone-aware analytics.
8. `202609180003_legal_acceptance.sql`: immutable, account-scoped terms acceptance with database-generated timestamps. Apply before deploying the acceptance gate.

9. `202609200001_orders_team_activity.sql`: item image references, optional descriptions for photo items, revision-checked order editing, named invitations/members, and immutable audit events. Existing orders and legacy invitations remain valid.
10. `202609200002_item_image_storage.sql`: private image bucket and member-scoped immutable uploads. Requires Supabase’s existing `storage` schema.

Apply the two September 20 migrations before deploying the new order/team UI. `storage` is provided by hosted Supabase; the tests supply a minimal fixture for policy checks. Do not apply test fixtures to production.

Use the dashboard SQL editor or the authenticated Supabase CLI. Application publishable keys cannot apply DDL migrations. No service-role key is necessary in the app.

Run `npm test` from the repository root to execute the actual migrations in PostgreSQL (PGlite), including role-based tenant-isolation tests. The test-only `auth` schema is a fixture, never a production migration. A hosted Supabase project already provides `auth.users`, `auth.uid()`, and the `anon`/`authenticated` roles.

11. `202609220001_paystack.sql`: verified merchant settlement accounts, private checkout references, service-only confirmation, payment locks and Paystack test/live reporting. Apply before enabling Paystack. See [payment setup](../docs/PAYSTACK_SETUP.md).

12. `202609220002_retire_legacy_payments.sql`: removes the legacy payment RPC, retires optional bank-account access, makes settlement setup owner-only, audits destination changes and adds payment request limits.

13. `202609230001_manual_payments.sql`: owner-published receiving accounts, manager-confirmed cash/direct transfers, audit records and live revenue aggregation. Apply before deploying the payment-choice UI.
14. `202609230002_fee_sharing.sql`: owner-only fee policy, authoritative customer quotes, explicit acceptance and frozen checkout amounts. Requires migration 13; apply before deploying fee-sharing checkout.
15. `202609230003_platform_admin.sql`: explicit platform-admin grants, database-enforced MFA, audited read-only support views and provider observation records. See `docs/PLATFORM_ADMIN.md` for bootstrap and recovery.

16. `202609230004_activity_pagination.sql`: 10-entry platform activity pages with a stable audit snapshot. Apply before deploying the updated admin pagination.

17. Apply `migrations/202609230005_support.sql` to enable business support reports, conversations and the platform Support inbox. Requires the platform admin and activity pagination migrations first. See `docs/SUPPORT.md` for the workflow and access rules.

Bulk fulfilment adds a private import bucket, durable worker queue and member-linked rider/remittance records in `202610040001_bulk_fulfilment.sql`. Apply it before deploying the new app. See [fulfilment deployment and QA](../docs/fulfilment-implementation.md) for the separately scheduled worker and required configuration.

For Supabase-managed scheduling, also apply `202610050001_import_worker_scheduling.sql` and follow [Import worker setup](../docs/IMPORT_WORKER_SETUP.md). The opt-in Cron registration is `ops/schedule-import-worker.sql`; it uses Vault and calls the protected Next.js endpoint every minute.
