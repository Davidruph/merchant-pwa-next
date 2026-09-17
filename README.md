# Markit merchant app

Next.js 16, React 19, Supabase Auth/PostgreSQL, Tailwind, and the app's existing custom UI. No shadcn or global state library is installed.

## Setup

1. Create a **fresh Supabase project**.
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's Connect dialog / API settings. These identify the project; RLS and verified user sessions authorize access. Do not add a service-role key to the browser or commit `.env.local`.
3. Apply every file in `supabase/migrations/` in filename order using the Supabase SQL editor, or use the Supabase CLI (`supabase link --project-ref YOUR_PROJECT_REF`, then `supabase db push`). CLI authentication/database credentials are separate from app environment variables. No remote migrations have been applied by this implementation.
4. In Supabase Authentication, enable email sign-in. Paste `supabase/templates/email-otp.html` into both the **Confirm signup** and **Magic Link** email templates, with subject **Your Markit verification code**. The template displays `{{ .Token }}` instead of a confirmation link, covering first-time verification and returning-user sign-in. Saving this file locally does not update hosted Supabase templates; save both templates in the dashboard and request a fresh code. The UI accepts Supabase's configurable 6–10 digit codes. Keep Supabase rate limits enabled. Set a suitable OTP expiration in the provider settings.
5. Configure custom SMTP in Supabase Authentication for production email delivery. Get the host, port, username/password, and verified sender from your email provider. SMTP secrets belong in Supabase, not in this app.
6. Set Supabase's Site URL to your deployed app origin. Allow `http://localhost:3000/auth/callback` for development and `https://YOUR_DOMAIN/auth/callback` for production. Use exact production redirect URLs.
7. Optional Google: create OAuth web credentials in Google Cloud, add the Supabase callback URL displayed in its Google provider configuration, and enter the Google client ID/secret **in Supabase**. Enable that provider, then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` and restart/rebuild. Google returns directly to session routing, never through the email OTP form.
8. Run `npm install`, then `npm run dev`.

The login page explains missing configuration rather than bypassing authentication. Restart the dev server after adding environment variables. A missing/unapplied database produces a retryable error rather than demo records.

Official setup references:
- https://supabase.com/docs/guides/auth/server-side/creating-a-client
- https://supabase.com/docs/guides/auth/auth-email-passwordless
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/social-login/auth-google

## Routes and data flow

- `/login`: email code sign-in and optional Google.
- `/auth/callback`: PKCE code exchange, fixed same-origin destination.
- `/onboarding`: verified session, autosaved business details, free-text "What do you sell?", invitation acceptance.
- `/merchant?view=...`: server-authenticated, membership-gated merchant views. View, search, filter, record ID, and page live in URL parameters.
- `/merchant/export`: authenticated, tenant-scoped customer NDJSON export in batches of 200.
- `/o/[token]`: expiring bearer-link order summary. No customer contact details, addresses, rider information, or private merchant controls. Links expire after 30 days. Anyone holding a link can read that summary.

`src/lib/auth.ts` verifies sessions and resolves membership. Every data access and mutation also checks authentication/membership; layout protection is supplementary. `src/proxy.ts` refreshes Supabase cookies without caching private responses. `src/lib/data.ts` provides bounded, paginated reads; `src/lib/actions.ts` validates Zod schemas and dispatches authorized database transactions. Presentation components do not call arbitrary database mutations.

Pagination uses 20 records with deterministic ordering and database counts. Home shows five recent orders, up to three orders needing attention, and database aggregates. Search is by customer name/phone prefix (and order number for orders); expenses support description matching. Customer spending and revenue exclude simulated payments. The business day defaults to Africa/Lagos; the saved timezone preference also supports UTC. Monetary fields are integer kobo throughout storage and domain data; inputs display naira.

## Payments: simulation only

Payments are deliberately **simulated**, as requested. Merchants can create requests, simulate success/failure, and continue the existing preparation/delivery flow. No payment provider is called and no money moves. All payment rows/events are tagged as simulation; the schema prevents presenting them as provider-confirmed payments. Success is idempotent and creates one status-history event. There are no fake external payment URLs.

When provider docs arrive, replace the `simulate_payment` transaction and its `mutate('payment', ...)` adapter with real request creation and signature-verified webhook processing. Add provider references, webhook event uniqueness, allowed provider/event checks, and appropriate amount/currency verification in a new migration. Update revenue calculations to consume only verified real payment events. Never turn simulated rows into historical real revenue.

## Team and privacy

Business owner/admins can create email-bound invitations, matching email/Google authentication. Invitations expire after seven days. A teammate signs in with their verified email and accepts during onboarding, or under More if already onboarded. More also lets members switch between their businesses. The selected business cookie never grants access; membership is verified again server-side. Creating an invitation does not send an email/WhatsApp message automatically. Owners can remove non-owner members and permanently delete their business after typing its exact name; deletion leaves their sign-in account available. staff cannot change business settings or invite members. Notifications are in-app activity; push delivery is not implemented.

All tenant tables have RLS. Browser roles have read-only table access; writes go through narrow, membership-checked transactions. Composite foreign keys prevent cross-business customer/order associations. New-business creation is atomic and idempotent. Totals are recalculated in PostgreSQL, and order/expense request IDs deduplicate retries. Status transitions are checked under row locks. Function search paths are fixed and anonymous access is limited to the public order projection.

## Verification

```
npm run typecheck
npm run lint
npm test
npm run build
# If your environment blocks Turbopack worker ports:
npm run build -- --webpack
# After a successful build, with local ports available:
npm run test:http
```

Tests use an isolated PostgreSQL engine (PGlite) and apply the actual migrations. Auth identity/roles are supplied by a minimal test-only `auth` schema. Tests execute RLS as `authenticated` and `anon`, checking every tenant table, cross-tenant mutation attempts, composite foreign keys, rollback, idempotency, simulated revenue exclusion, invitations/roles, and public projections. Fixtures exist only in tests; no production seed data is inserted.

**Still required on the configured Supabase project:** send and verify a real email code; resend/expiry checks; Google success/cancellation; session refresh and direct navigation; apply migrations; repeat tenant isolation checks with two real users. Local database tests do not validate Supabase email delivery, OAuth provider setup, PostgREST relationship discovery, or remote infrastructure. Live email and Google sessions have not been exercised against your project.
