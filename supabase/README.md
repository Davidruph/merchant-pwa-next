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

Use the dashboard SQL editor or the authenticated Supabase CLI. Application publishable keys cannot apply DDL migrations. No service-role key is necessary in the app.

Run `npm test` from the repository root to execute the actual migrations in PostgreSQL (PGlite), including role-based tenant-isolation tests. The test-only `auth` schema is a fixture, never a production migration. A hosted Supabase project already provides `auth.users`, `auth.uid()`, and the `anon`/`authenticated` roles.
