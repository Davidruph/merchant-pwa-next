# Kanti: features, how they work, and what to add next

Updated: 21 September 2026

## 1. Current position

Kanti brings customer records, orders, fulfilment, receipts, expenses, team activity and business insights into one merchant workspace. It supports phones, tablets and laptops, home-screen installation, and light/dark appearance.

The core features below are implemented in the repository. **Implemented does not mean verified on the live Supabase project.** Local automated checks have covered application behaviour and database rules, but hosted authentication, storage, deployment configuration and physical-device installation still require verification.

Payments are intentionally simulated until the payment provider documentation and integration are ready. No real money is collected by the current payment flow.

## 2. What works and how it works

### Landing page

**What works:** A responsive public page introduces Kanti, explains its features, answers common questions, and directs visitors to sign in. It includes animations, copyright, terms, privacy choices and an appearance selector.

**How it works:** Signed-out visitors see the landing page at `/`. Signed-in visitors are routed towards their business workspace or onboarding, with the required legal acceptance check. The page highlights orders, customers, receipts, expenses, insights, teamwork and installation. Animations respect reduced-motion preferences.

**Value:** Visitors can understand what Kanti does and whether it fits their business before creating an account.

### Email and Google sign-in

**What works:** Passwordless email-code sign-in, code verification, resend with a 60-second UI cooldown, and an optional Google sign-in flow.

**How it works:**

1. The user enters an email and taps **Send sign-in code**.
2. The app asks Supabase Auth to send the email.
3. The user enters the received code and taps **Verify & sign in**.
4. Supabase establishes the session; Kanti resolves the user's next destination.
5. Users who have not accepted the current terms visit the acceptance screen before accessing onboarding or the workspace.

New and returning users use the same email form. Google sign-in uses OAuth instead of Kanti's email-code screen. Existing valid sessions do not require a new code on every visit.

**Setup dependency:** Both Supabase **Confirm signup** and **Magic Link** email templates must display `{{ .Token }}`. The prepared template is `supabase/templates/email-otp.html`; saving the local file does not update hosted templates. Production email delivery also needs the appropriate SMTP configuration. Google requires provider credentials, redirect URLs and the app's Google enablement setting.

### Business onboarding and settings

**What works:** Business setup, draft saving during onboarding, business name, phone number, a description of what the business sells, and an optional business account number.

**How it works:** An authenticated user completes the setup form. A database transaction creates the business and owner membership together. Retry protection avoids creating duplicate businesses from repeated submissions. Existing details can be updated in Business Settings.

The account number is stored as text and validated as ten digits, preserving leading zeroes. Its separate database access rules restrict it to owners/admins. It is not included in staff data or public order summaries.

**Limit:** Storing an account number does not verify bank ownership, create a settlement account or enable payouts.

### Customers

**What works:** Create and edit customer records, search by name/phone prefix, view customer order history, and start an order from a customer profile.

**How it works:** Customer records belong to a business. Server checks and database policies scope access to business members. Lists are paginated instead of loading all customers at once. Customer spending calculations exclude simulated payments.

A phone contact picker is offered where supported and asks for access only after the user presses its button. Users can always type or paste details and review a selected contact before saving.

**Value:** Repeat orders can reuse existing customer details instead of asking for the same information again.

### Order creation and drafts

**What works:** Customer selection, item names/photos, quantities, prices, pickup or delivery, delivery address and fee, totals, and saved unfinished drafts.

**How it works:**

1. Choose or create the customer.
2. Add items using a name, a photo, or both.
3. Enter quantities and prices.
4. Choose pickup or delivery and complete the relevant details.
5. Save the order; the database validates the request and recalculates totals.

Amounts are stored as integer kobo and displayed as naira. Request IDs protect against duplicate orders on retries. Drafts are scoped to the account and business in the current tab's session storage. Completing the order or signing out through More clears them. When storage is unavailable, an in-memory fallback lasts until refresh.

**Limit:** Drafts are not synced across devices, and orders cannot be saved offline.

### Item photos

**What works:** Private item uploads and photos on authenticated order and receipt screens.

**How it works:** The upload endpoint checks membership, request origin, file size and the decoded image format. JPEG, PNG and WebP inputs are accepted up to 5 MB and 25 million decoded pixels. Images are resized to fit within 1280 × 1280, stripped of metadata, and saved as WebP in private Supabase Storage.

Image reads require authentication. Cross-business image references are rejected. Public order links do not expose private image paths.

**Operational dependency:** Apply the storage migration and schedule cleanup of abandoned uploads. The maintenance script defaults to a dry run and can remove unreferenced images older than seven days after review.

### Order progress and editing

**What works:** Order status tracking, preparation/fulfilment actions, searchable order lists, and controlled editing of eligible orders.

**How it works:** Database transactions validate status transitions. Owners/admins can edit an order only while it is awaiting payment, its payment status is unpaid/failed, and no pending/paid payment request blocks it. They can update customer, items, prices, quantities, fulfilment, address and fee. Totals are recalculated atomically.

A revision check rejects stale edits if another change has already updated the order. Paid orders and orders already in fulfilment remain locked.

**Value:** Merchants can correct eligible orders while protecting records that have progressed further.

### Receipts

**What works:** Complete order receipts with business/customer details, item names/photos, quantities, prices, subtotal, delivery fee, total, payment information and dates.

**How it works:** The receipt uses saved order data. Users have two actions:

- **Download receipt:** generates and downloads the complete receipt as a PNG image.
- **Print / save PDF:** opens the browser's print dialog, where available PDF options can be selected.

There is no native Share receipt button or order-number-copy fallback. Receipt generation is recorded in the activity history. Receipts retain a white paper background in dark mode. Simulation and outstanding-payment notices remain visible where applicable.

**Limit:** PDF saving uses the browser/operating-system print controls; it is not a separate server-generated PDF download.

### Payments

**What works:** Creating a payment request and simulating success or failure to exercise the order workflow.

**How it works:** Payment transactions are explicitly tagged as simulations. Repeated success requests do not duplicate completion events. Simulated collections are kept separate from real revenue in reporting.

**Not live:** Payment gateway checkout, real collection, provider-confirmed webhooks, settlement, refunds and reconciliation.

**Next integration point:** Connect the provider through server-side request creation and verified webhook handling. Validate event signatures, currency and amounts, deduplicate provider events, and preserve the distinction between old simulations and real transactions.

### Customer-facing order links

**What works:** A limited order summary at `/o/[token]`.

**How it works:** An expiring bearer link exposes a narrow projection of the order: business name, order information, status, items and totals. Links expire after 30 days. Anyone holding the link can view that summary.

Customer contact details, delivery addresses, private photos and merchant controls are excluded.

**Limit:** This is an order-status summary, not a customer account portal or a live checkout page.

### Expenses and business analytics

**What works:** Recording expenses with description, amount, category and date; owner/admin analytics for 7, 30 or 90 days.

**How it works:** The database aggregates metrics for the selected business and period. Reports include order counts/value, average order value, customers ordering, order status, daily trends, most-ordered products and expense categories. Period comparisons use the preceding equal-length period.

Order metrics use order creation dates; expenses use spending dates; collected revenue uses payment completion dates. Cancelled orders are excluded from order value and product rankings. The saved timezone supports Lagos or UTC.

**Decision value:** Identify frequently ordered products, changes in order activity, orders needing follow-up and larger spending categories.

**Limits:** Analytics depend on recorded data. Simulated payments do not count as revenue. Revenue minus recorded expenses is not a complete profit calculation. Stock costs, unrecorded expenses, taxes and refunds are not a full accounting model here.

### Team access and invitations

**What works:** Named invitations, staff/admin roles, acceptance, member details, updating one's own display name, and switching between businesses.

**How it works:**

1. An owner/admin enters the teammate's name, email and role.
2. Kanti creates an email-bound invitation that expires after seven days.
3. The inviter copies and sends the instructions/app URL manually.
4. The teammate signs in with the invited email, accepts required terms, and accepts the invitation.
5. They join the existing business without needing to create another business.
6. An already-onboarded user can accept from More and switch businesses there.

**Important:** Creating an invitation does not automatically send an invitation email or WhatsApp message. The login email code is sent separately when the teammate requests it on the login page.

| Role | Main access |
| --- | --- |
| Owner | Daily operations, business management, analytics, invitations, removal of non-owner members, business deletion |
| Admin | Daily operations, business settings, analytics, invitations and editing eligible orders |
| Staff | Daily orders, customers, expenses and receipts; restricted from management settings, analytics and bank account data |

### Activity history and notifications

**What works:** In-app activity plus audit records for supported changes to orders/items, customers, expenses, team membership, invitations and generated receipts.

**How it works:** Database events store the actor's account ID, a name snapshot, action, resource ID and timestamp. This makes changes attributable even if a member later changes their display name. Historical changes made before audit recording was introduced are not reconstructed.

**Limit:** Notification settings currently concern in-app behaviour. Push notification delivery and automatic transactional messaging are not connected.

### Navigation and responsive layout

**What works:** Readable clean URLs, persistent major navigation, desktop sidebar, mobile/tablet bottom navigation, search/filter/page state, and safe back-navigation fallbacks.

**How it works:** Routes such as `/orders`, `/customers` and `/settings/team` map to merchant views. Legacy `/merchant?view=...` links redirect to the matching route. The app uses known workspace history where possible and explicit parent destinations for direct-entry cases.

Prefetching, short router retention, concurrent independent reads and avoiding unnecessary refreshes reduce navigation work. Membership is still checked server-side. Save confirmations fade after one minute and can be dismissed; errors remain visible.

**Limit:** Navigation performance still depends on hosting, network conditions and database response times. Production builds are the appropriate environment for measuring it.

### Installation and offline behaviour

**What works:** PWA manifest, icons, standalone launch, service worker, dashboard install suggestion, and installation help under More.

**How it works:** Android uses the browser's native install prompt when available, with menu instructions otherwise. iPhone/iPad show steps for locating Share and Add to Home Screen, including Safari's hidden menu and a copy-address fallback for in-app browsers. Dismissing the suggestion hides it for seven days.

**Offline limit:** The worker caches a generic offline page only. It does not cache private business pages, customer data or item photos, and it does not queue offline changes. Internet access is required to load business data and save work.

### Light, dark and system appearance

**What works:** Light, Dark and System choices under More → Appearance, on login, and in the landing footer.

**How it works:** The preference is saved locally in the browser. System follows the device colour setting, including changes while the app is open. Shared colour tokens update the workspace and public screens. Next.js's supported script component initializes the theme before hydration; a client listener handles subsequent changes. Receipts remain paper-coloured.

**Limit:** Appearance is a device/browser preference, not an account setting synced across devices.

### Privacy, legal pages, exports and deletion

**What works:** Public terms/privacy pages, account-level acceptance of the current terms, separate optional public-page analytics choices, customer export and owner-confirmed business deletion.

**How it works:** Acceptance records have database timestamps and cannot be edited by clients. Optional analytics stays off until the visitor opts in; authenticated routes and public order tokens are excluded. The choice can be changed or withdrawn.

Customer export downloads tenant-scoped NDJSON in batches. Business deletion requires the owner to type the business name and removes the business data while leaving the sign-in account available. Orphaned storage objects need the separate cleanup process.

**Limits:** The export is not an all-data spreadsheet or backup. Terms/privacy text is a draft, not evidence that operational compliance is complete. Operator identity/contact details were intentionally omitted at your request. Registration and legal/operational readiness have not been verified by this code review.

## 3. How the technical foundation works

| Layer | Responsibility |
| --- | --- |
| Next.js / React | Public pages, authenticated routes, forms, navigation and server operations |
| Tailwind and custom UI | Responsive layout, reusable controls and semantic theme colours; no shadcn dependency |
| Supabase Auth | Email codes, optional Google authentication and sessions |
| Supabase PostgreSQL | Persistent business records, validation, aggregates and atomic transactions |
| Row-level security | Restricts tenant data to authorised business members |
| Supabase Storage / Sharp | Private image storage and server-side image validation/transformation |
| Service worker | Installation support and a generic offline fallback |

Normal flow: **user action → validated server operation → authorised database transaction → refreshed affected view**.

Browser-facing keys identify the Supabase project; they do not bypass authorisation. Business membership is checked on server operations, and database rules prevent cross-business access. Money totals are calculated on the server. Destructive actions and editing rules are enforced beyond the visible interface.

## 4. Verification and production dependencies

### Verification completed during implementation

- Production builds, lint and TypeScript checks have passed for the implemented changes.
- Local PostgreSQL tests exercise actual migrations, tenant isolation, transaction rules, retries, role permissions, image references and edit conflicts.
- Browser checks cover customer/order/receipt flows, navigation, invitation controls, contact-picker behaviour, PWA controls, privacy choices and themes.
- Dark-mode checks cover desktop/phone layouts, saved/system preferences, blocked browser storage, form colours and paper receipt colours.
- The theme-script fix passed browser navigation checks without script or hydration console errors.

These results come from implementation checks, not a fresh full test run performed for this document. Merchant browser tests use isolated transport doubles; public-page tests use a production Next server. Phone viewport tests do not replace physical iPhone/Android testing.

### Before considering the app production-ready

1. Confirm all ten migrations are applied to the hosted Supabase project in filename order. This session has not applied or verified remote migrations.
2. Confirm production environment variables, site URL and authentication callback URLs.
3. Save both OTP email templates in Supabase and configure production SMTP.
4. Exercise real email sign-in, resend/expiry, optional Google sign-in and session refresh.
5. Use two real businesses/accounts to verify hosted tenant isolation, invitations and role restrictions.
6. Verify uploads, authenticated image reads, receipts and public order links against hosted storage/database services.
7. Deploy over HTTPS and test installation, printing/PDF saving and contact selection on physical devices.
8. Schedule and review abandoned-image cleanup; establish backup and restore procedures.
9. Resolve the remaining operator/legal and operational details before public launch.
10. Integrate and validate real payments when the provider documentation is available, as planned.

Setup details: [project README](../README.md). Migration order: [Supabase README](../supabase/README.md).

## 5. What we could add next

These are proposals, not currently delivered features. Priorities reflect the existing product and your plan to connect payments last.

| Priority | Addition | Benefit | Main dependency or design work |
| --- | --- | --- | --- |
| Next | Product catalogue and saved item prices | Faster repeat order entry and consistent product names | Product/variant model, image reuse and permissions |
| Next | Automatic invitation emails | Removes manual copying and makes joining a team easier | Email provider, invitation links, resend/revoke controls and delivery tracking |
| Next | Discounts | Supports merchant promotions | Clear rules for totals and receipts |
| Next | CSV exports for orders and expenses | Easier record keeping and accountant handoff | Export permissions, filtering and large-export handling |
| Next | Better analytics filters | Answers questions by product, customer or team member | Reliable categories/product IDs and clear metric definitions |
| Later | Inventory and low-stock alerts | Helps avoid selling unavailable items | Stock movements, reservations, returns and concurrent updates |
| Later | Customer reminders and updates | Reduces manual follow-up | Message templates, preferences, provider integration and delivery logs |
| Later | Returns, refunds and credit notes | Keeps post-sale changes traceable | Order adjustment rules and payment-provider support |
| Later | Delivery partner integration | Reduces repeated delivery data entry | Courier API documentation, costs, statuses and failure handling |
| Later | Push notifications | Brings important updates to installed app users | Push subscriptions, server delivery and permission UX |
| Later | Offline order drafts with sync | Useful during unreliable connectivity | Device data protection, conflict resolution and retry/duplicate handling |
| Later | Multiple locations | Supports shops with separate branches | Branch permissions, stock allocation and reporting |
| Payment stage | Live payment gateway and reconciliation | Collects real money and matches transactions to orders | Provider docs, credentials, webhooks, settlement and refund rules |
| Operations | Error monitoring, delivery logs and restore drills | Makes support and incident recovery more reliable | Hosting setup, access controls and documented ownership |

### Suggested delivery order

First verify the hosted foundation and physical-device experience. Then reduce daily merchant effort with a catalogue, invitation emails and better exports. Add deeper inventory and messaging workflows once the data model is stable. Complete the live payment integration at the final payment stage you requested.

## 6. Where to find the implementation

| Area | Files |
| --- | --- |
| Landing | `src/components/landing/LandingPage.tsx` |
| Login and onboarding | `src/components/auth/` |
| Session and membership | `src/lib/auth.ts`, `src/proxy.ts` |
| Reads, writes and validation | `src/lib/data.ts`, `src/lib/actions.ts`, `src/lib/domain/` |
| Workspace and screens | `src/components/MerchantApp.tsx`, `src/components/merchant/` |
| Receipt generation | `src/components/merchant/Receipt.tsx` |
| Image handling | `src/app/api/item-images/route.ts`, `src/lib/item-images.ts` |
| Public order summary | `src/app/o/[token]/page.tsx` |
| Installation | `src/components/pwa/Install.tsx`, `src/app/manifest.ts`, `public/sw.js` |
| Appearance | `src/components/theme/Theme.tsx`, `src/lib/theme-script.ts`, `src/app/globals.css` |
| Legal and consent | `src/app/terms/`, `src/app/privacy/`, `src/app/legal/`, `src/components/legal/` |
| Database migrations | `supabase/migrations/` |
| Maintenance | `scripts/cleanup-item-images.mjs` |
| Automated checks | `tests/`, `tests/browser/`, `scripts/http-smoke.mjs` |

## Customer credit update

Deposits, customer balances, due dates, payment history and fulfilment on credit are implemented. See [migration and workflow notes](CUSTOMER_CREDIT.md).
