# Kanti merchant app

**Paystack update:** Hosted checkout and merchant subaccounts now support a flat ₦50 Kanti fee, merchant-borne processing fees, and test/live separation. See [Paystack setup and current limitations](docs/PAYSTACK_SETUP.md). Earlier dated sections below document migration history; the old payment flow and optional bank field are now retired.

[Product handover: features, workflows, production dependencies and roadmap](docs/KANTI_PRODUCT_HANDOVER.md)

[Weekly inactivity check-in emails](docs/INACTIVITY_EMAILS.md)

Next.js 16, React 19, Supabase Auth/PostgreSQL, Tailwind, and the app's existing custom UI. No shadcn or global state library is installed.

## Setup

1. Create a **fresh Supabase project**.
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's Connect dialog / API settings. These identify the project; RLS and verified user sessions authorize access. Do not add a service-role key to the browser or commit `.env.local`.
3. Apply every file in `supabase/migrations/` in filename order using the Supabase SQL editor, or use the Supabase CLI (`supabase link --project-ref YOUR_PROJECT_REF`, then `supabase db push`). CLI authentication/database credentials are separate from app environment variables. No remote migrations have been applied by this implementation.
4. In Supabase Authentication, enable email sign-in. Paste `supabase/templates/email-otp.html` into both the **Confirm signup** and **Magic Link** email templates, with subject **Your Kanti verification code**. The template displays `{{ .Token }}` instead of a confirmation link, covering first-time verification and returning-user sign-in. Saving this file locally does not update hosted Supabase templates; save both templates in the dashboard and request a fresh code. The UI accepts Supabase's configurable 6–10 digit codes. Keep Supabase rate limits enabled. Set a suitable OTP expiration in the provider settings.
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

## Payments: Paystack

Hosted checkout uses verified merchant subaccounts, a flat ₦50 Kanti fee and merchant-borne processing charges. Bank setup is owner-only. Signed webhooks and server-side verification confirm payments through idempotent database transactions. Paystack test transactions remain labelled and excluded from live revenue.

The old payment controls, server action and database RPC are retired. The optional bank field is removed; only verified settlement details are used. Apply both September 22 migrations before deploying. See [Paystack setup](docs/PAYSTACK_SETUP.md) for configuration and operational limitations.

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

## Navigation, team access, bank accounts, and analytics (18 September)

For an existing database with the initial five migrations already applied, apply only these new migrations, in order:

1. `supabase/migrations/202609180001_business_accounts.sql`
2. `supabase/migrations/202609180002_business_analytics.sql`

A fresh project should apply all migrations in filename order. These changes have been tested locally; they have not been applied to the hosted project by this session.

- **Navigation:** verified JWT claims replace the per-view Auth user lookup. Tenant membership is still checked on every server read, with RLS on all database operations. Independent queries run concurrently. Bottom tabs and More links prefetch; the browser router retains pages for 30 seconds. Server Actions invalidate merchant pages after writes, so no additional client refresh is needed. Back buttons use browser history within the current merchant visit, preserving filters and pagination, with safe fallbacks for direct entry. Navigation no longer disables every field or inserts a page-shifting green banner. Restart the dev server after the Next configuration change. Automatic prefetching works in production; use `npm run build -- --webpack` and `npm start` when checking navigation speed.
- **Team invitations:** create an invitation with the teammate's exact email and choose Staff or Admin. Share the copied instructions/app URL yourself; no invitation email is sent automatically. They authenticate with that email, see “Join your team,” accept, and enter the existing business dashboard without creating a business. An existing merchant accepts from More and can switch businesses. Staff manage daily operations; admins also manage business settings/invitations. Owners control member removal and business deletion.
- **Business account number:** optional during onboarding and editable in Business Settings. It is validated as ten digits and stored as text, retaining leading zeroes. A separate RLS-protected table restricts it to owners/admins; it is absent from public order summaries and staff payloads. This stores the number only: no bank verification, payouts, or live payment collection is implied.
- **Business analytics:** More → Analytics is available to owners/admins. Choose 7, 30, or 90 calendar days in the saved timezone. Figures include order value/count, recorded collections, expenses, average order value, customers, order status, daily trends, leading products, and expense categories. Revenue uses payment completion dates; order metrics use order creation dates; expenses use their recorded spending date. Comparisons use the preceding equal-length period. Cancelled orders are excluded from order value/product rankings. Simulation totals are separate and never revenue. Revenue minus expenses is labeled as a recorded balance, not profit. No raw full-table datasets are downloaded for charts.

The Google button uses Google's official G asset from `https://developers.google.com/static/identity/images/g-logo.png`. Google visibility still requires `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` and provider setup in Supabase. This change does not alter OAuth configuration.

## Kanti interface

Signed-out visitors see the responsive Kanti landing page at `/`; signed-in visitors continue to their workspace or onboarding. Merchant screens use a desktop sidebar and mobile/tablet bottom navigation. Save confirmations can be dismissed immediately and fade after one minute; errors and payment notices stay visible. Role and timezone menus support keyboard navigation and stay anchored beneath their fields. Landing animations respect reduced-motion preferences.

## Legal pages and consent

Public `/terms` and `/privacy` pages are linked from the landing page, login and workspace More menu. The landing footer includes copyright and no payment simulation notice; transaction screens retain their simulation labels.

Apply `supabase/migrations/202609180003_legal_acceptance.sql` before deploying. New and existing authenticated users must accept the current terms and acknowledge the privacy notice at `/legal/accept` before entering onboarding or the workspace. Google and email sign-ins share this check. Acceptance records belong to the authenticated account, use database timestamps and cannot be edited by clients; they are distinct from optional analytics permission. Declining allows sign-out.

Public-page Vercel Analytics loads only after an explicit browser opt-in. Essential-only is equally available, preferences expire after 180 days, and Privacy choices allows withdrawal. Query strings, fragments, authenticated pages and public order tokens are excluded from this analytics integration. Storage failures keep optional tracking off. External Google Fonts loading was removed so merely visiting does not request remote fonts.

The legal text is a draft for review by a Nigerian lawyer, not a compliance certification. At the operator’s request no operator identity, address or contact section has been published. Supply a working rights-request channel and operator details before public launch; confirm actual retention schedules, provider regions and lawful transfer safeguards, processor agreements, and any applicable NDPC obligations. These operational details cannot be established from the repository. Kanti is not represented as a registered company. No optional marketing consent is collected.

When publishing materially revised terms, keep the previous text for evidence and update `LEGAL_VERSION`, the SQL version constraint, and the displayed version/date together. Existing account acceptance then requires renewal. Browser analytics choices are stored locally and are not a central auditable consent register; assess any additional consent-evidence requirements before launch.

## Orders, navigation, receipts and installation

Apply the two `20260920…` migrations in order before deploying this update. They add fields without removing existing data and configure the private `order-item-images` bucket. The earlier legal-acceptance migration must also be present.

- **Routes:** `/dashboard`, `/orders`, `/orders/[id]`, `/orders/[id]/edit`, `/orders/[id]/receipt`, `/customers`, `/customers/[id]`, `/settings/team`, and the other workspace sections. Legacy `/merchant?view=…` links redirect to the appropriate route. Filters, search, page and analytics period stay in query parameters. The bottom menu is available on detail screens; desktop keeps the sidebar. Child order screens replace each other, and the app uses actual back history only when a known parent is available.
- **Order drafts:** item and fulfilment changes are retained in per-tab session storage, scoped to account and business. Refreshing a wizard step restores the draft. Finishing an order or signing out through More clears it. If browser storage is unavailable, an in-memory fallback works until refresh. New orders keep an idempotency key across retries.
- **Photos:** name-only, photo-only and combined items are accepted. Uploads require membership, a same-origin request, JPEG/PNG/WebP input up to 5 MB and at most 25 million decoded pixels. Sharp verifies the real format, strips metadata and produces a WebP up to 1280×1280. Images are private, immutable and read through an authenticated no-store endpoint; image paths from other businesses are rejected. Public status links do not expose private image paths.
- **Editing:** owners and admins may edit orders that are still awaiting payment, with unpaid/failed status and no pending/paid payment request. Customer selection, items, quantities, prices, fulfilment, address and delivery fee update the existing order atomically. The server recomputes totals. A revision check rejects concurrent edits; payment-state checks run while the order is locked. Paid and fulfilment-stage orders remain locked. A failed payment request’s amount is reconciled with the revised total.
- **Receipts:** the business receipt reuses saved business/customer details, items, quantities, prices, subtotal, delivery fee, total, status, method where recorded and dates. Download the full receipt as a PNG in one click or use Print / save PDF. Photo-only items include their image. Payment simulation remains clearly labelled on the receipt. Receipt generation is recorded in the activity log. Receipt controls do not invoke native sharing or copy order references.
- **Contacts:** the Contact Picker runs only from the user’s button press in a supported secure browser. Names and phone numbers can always be typed or pasted. Selected contacts must be reviewed before saving.
- **Team:** invitations collect a name, email and role. Accepted names appear in membership lists, with member details and a self-service name field. Existing unnamed members fall back to their email label; existing invitations still work. Audit records store actor UUID plus a name snapshot, action, resource UUID, timestamp and relevant context. They cover orders/items, customers, expenses, membership, invitations and generated receipts. Old activity is not retroactively attributed.
- **PWA:** Kanti has a manifest, regular/maskable PNG icons, Apple icon, standalone display and a service worker. Serve over HTTPS. Installation suggestions appear at the top of the dashboard when appropriate and are always accessible in More; recent dismissal suppresses suggestions for seven days and installed apps suppress them. iPhone/iPad gets an expandable guide showing the Share icon, Safari’s hidden Page Menu, Chrome instructions and an in-app-browser copy-address fallback. Android uses the native install prompt when available, with browser-menu instructions otherwise. The worker caches only `/offline.html`, never private business pages, responses or photos. Offline writes are not queued; a connection is required to save.

### Image maintenance

Unreferenced photos (for example from abandoned drafts or deleted businesses) stay private until cleanup. Schedule `node scripts/cleanup-item-images.mjs` in a trusted server environment with the project URL and a server-only `SUPABASE_SERVICE_ROLE_KEY`; it defaults to a dry run. After reviewing retention needs, use `--apply` to remove unreferenced images older than seven days through the Storage API. It rechecks references before removal. Do not put this maintenance key in `NEXT_PUBLIC_*`, the browser, or the normal application deployment. Very old drafts may need a photo re-upload after cleanup.

### Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build -- --webpack`, `npm run test:http`, and `npm run test:browser` (Chrome installed). PostgreSQL tests execute actual migrations and verify RLS, image references, immutable audit identity, revision conflicts and paid-order locks. Playwright exercises the actual merchant components with isolated transport doubles, plus public pages and PWA offline behaviour against the production Next server; it uses desktop and phone viewports. The harness lives outside `src` and introduces no production authentication bypass. Hosted Supabase uploads/authentication, native OS sharing, real phone contacts and physical iOS/Android installation require a final device check after deployment.

Appearance supports Light, Dark and System under More, on the login page and in the landing footer. The preference is local to the browser; System follows device changes. Receipts retain light paper colours for printing and PDF export.

### Direct transfer and cash payments

Merchants can now share orders for direct transfer or cash without a Kanti transaction fee, alongside optional Paystack checkout. Owners publish receiving accounts; owners/admins explicitly confirm funds received. Receipts and revenue include these payments. Apply `202609230001_manual_payments.sql` before deploying. See [payment setup](docs/PAYSTACK_SETUP.md#direct-transfers-and-cash) for permissions, fee estimates and checkout reconciliation limits.

### Internal platform admin

`/admin` provides MFA-protected, read-only business/payment support and reconciliation. Access requires an explicit database grant, separate from merchant roles. Apply `202609230003_platform_admin.sql` and follow [platform admin setup](docs/PLATFORM_ADMIN.md). Gross platform fees and known refund/dispute exposure are displayed separately; this is not a settlement ledger.


### Consent persistence checks

Analytics choices are saved in localStorage under `kanti-analytics-consent-v1`, with
`version`, `allowed` and `savedAt`, and expire after 180 days. They are specific to the
browser and origin, not stored as a user-account setting or Supabase consent record.
Visitors are asked again when moving to getkanti.com from another hostname.

Writes are read back before analytics can start. Failed writes keep analytics off
in the current tab and attempt to delete any previous opt-in, preventing a stale
permission from returning after reload. If storage cannot be removed either, the
banner explains that the visitor must clear the site’s stored data before reloading.
Browser tests cover opt-in/rejection, reloads, new tabs, withdrawal, cross-tab changes,
expiry, invalid records, storage failures, private routes and URL redaction.

### Customer credit and partial payments

Orders support deposits, multiple cash/transfer receipts, Paystack balance settlement, customer balances, optional due dates and owner/admin credit approval. See [setup and migration notes](docs/CUSTOMER_CREDIT.md). Apply `supabase/migrations/202609280001_customer_credit.sql` before deploying this version.

Order details have a sticky toolbar for Payment, Edit, Receipt and Activity, with credit, sharing and cancellation under More. The next fulfilment action stays visible beneath the shortcuts. Payment setup notices distinguish missing app configuration from a missing business settlement account. These interface changes need no additional migration.

### Money owed and quick actions

The dashboard now links directly to Add a debt, Record a payment, and Money owed. Vendors can bring in an existing unpaid balance without recording a new sale, review customer debts, and record instalments. Apply `supabase/migrations/202609290001_opening_debts.sql` before deploying these screens. See [customer credit notes](docs/CUSTOMER_CREDIT.md) for balance/accounting rules and migration order.
