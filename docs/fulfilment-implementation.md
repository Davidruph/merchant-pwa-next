# Bulk fulfilment implementation

## Repository audit (before implementation)

- Orders: `src/lib/actions.ts` validates `orderSchema`, then calls the transactional `create_order` RPC. It creates customers, items and status history, calculates totals and deduplicates by business/request UUID. Imports must call this RPC inside their row transaction.
- Customers: `save_customer`; no separate catalogue, variants or inventory tables exist. Imported descriptions and supplied unit prices therefore use the existing free-form order item model. No invented catalogue is introduced.
- Payments/receipts: `confirm_manual_payment`, `payment_requests`, `payment_events`, `received_kobo`, credit approval and revision checks. Collection reports require operations acceptance before entering this ledger; remittance verification must not record customer payment twice.
- Delivery: extend the existing one-per-order `fulfilments` table; retain existing manual delivery flow. Add immutable attempt history and member-linked assignments.
- Workspace: `business_members`, `business_invitations`, `invite_member`, `accept_invitation`, `requireMerchant`, `is_member`, `is_manager`. Existing owner/admin manage operations; staff retain current access. Add rider to the same invitation/membership model with assignment-only projection, excluding riders from broad commerce membership checks.
- Audit/notifications: reuse `write_audit`, `audit_events`, `notifications` and the Activity screen.
- Analytics: existing canonical orders and verified payment records remain the source. Operations totals use database records.
- Jobs/imports: no existing scheduler, queue or spreadsheet utility. Add a durable PostgreSQL queue with expiring leases, a separately invoked worker and bounded transactional commits. An external scheduler must run the worker; no detached HTTP work.
- UI: Next App Router, Tailwind theme tokens, existing server session and workspace navigation. Local Next 16.3.5 route and forms guides read before changes.

## Design decisions

Parsing and order creation are separate background stages, with an explicit review/approval between them. A file claiming prepaid never confirms receipt of money. Existing owner/admin payment verification remains authoritative. Amounts in templates are unit prices in naira; database ledgers use integer kobo. Rows with the same external reference may represent multiple items only when customer/delivery fields agree.

## Implemented surfaces

- `/fulfilment`: upload/template, persisted queue status, explicit approval, column remapping, editable failed rows, paginated row review, state/area/batch/payment/date/rider/status filters, bulk assignment, rider coverage, COD credit approval, collection review, remittances, signed adjustments and all-time rider balances.
- `/rider`: assigned customer contact/address/items, actual COD amount, delivery outcomes and discrepancy confirmation. Rider identities reuse team invitations. Broad commerce tables/RPCs remain unavailable to riders.
- `/activity`: displays the existing notifications alongside existing audit history.
- Existing manual orders, receipts, payments and analytics continue using their original services. `advance_order` directs assigned delivery completions through the managed delivery workflow.

## Database and storage deployment

Apply `supabase/migrations/202610040001_bulk_fulfilment.sql` after all existing migrations, first in a staging Supabase project. It extends members, invitations, orders and fulfilments, adds the import queue/rows, delivery attempts, collection reviews, rider remittances and adjustments, and grants scoped RPC access. No live migration was applied during implementation.

The migration creates the **private** `order-imports` bucket (5 MB limit). Objects use `{business_id}/{batch_id}/original.csv|xlsx`. Only an authorized manager may prepare a batch and obtain a signed upload token. The browser uploads directly to Storage, then queues the batch; neither web request parses or creates orders. Storage insertion is restricted to the uploader's reserved path, with no authenticated update/delete policy. Other businesses and riders cannot read files. The service worker downloads and deletes through the Storage API.

## Worker deployment (required)

The supported hosted setup is **Supabase Cron → authenticated POST to the Next.js Node worker → Supabase queue and Storage**. No separate worker server is required. Follow [the scheduling setup](IMPORT_WORKER_SETUP.md).

The route awaits its work, uses a 45-second budget with reserve time and requests a 60-second hosting limit. It releases unfinished jobs back to the queue between chunks, so the next minute can resume immediately. Individual network calls time out after five seconds. A hard process kill still recovers through the existing five-minute lease expiry. Validation resumes from persisted group counts; order commits remain bounded to 25 orders per transaction. Stale workers cannot release or mutate a newly claimed job.

The CLI `npm run worker:imports` remains available for a separately scheduled Node process, using the same worker with a four-minute budget. Use either the hosted Cron setup or the CLI as your normal scheduler.

Completed files and abandoned uploads are removed after `IMPORT_RETENTION_DAYS` (default 14, range 7–90). Unfinished review/retry source files remain available. Cleanup runs when time remains; normalized rows and financial history are retained.

## Manual staging QA

1. Apply all migrations; configure the worker. Sign in as owner/admin and invite a rider through Team settings. Accept that invitation using a second account.
2. Upload the CSV template or a single-sheet XLSX with 80+ rows and some invalid phones/quantities. Confirm the upload returns before order creation, the worker produces review results, and Activity shows a notification.
3. Change a column mapping or edit a failed row. Verify that no orders exist until explicit approval. Approve, then reupload the same source/external references and confirm that existing orders are reused.
4. Terminate a worker after a committed import chunk; after lease expiry, run another worker. Confirm counts converge and order count does not duplicate.
5. Filter by state/area, select orders and assign a rider. Check the out-of-coverage warning, explicit override, stale-tab rejection and reassignment history.
6. Approve credit for COD or confirm actual prepaid funds using Kanti's payment screen. Rider login should show only assigned deliveries; direct unrelated order/customer/payment queries must return no business data.
7. Report delivered COD with exact, partial and zero collection. A report alone must not affect received revenue or accepted liability. Accept valid collections through operations; verify existing receipts and analytics reflect them once.
8. Record a partial remittance. Balance must stay unchanged until verification. Verify and check the reduction; repeat with a full settlement. Retry a reference and confirm it cannot create another remittance. Record an explicit signed adjustment with a reason.
9. Test two tabs assigning/reporting the same order, cancellation/return/reschedule, removing access from an import approver, business deletion and cross-business Storage access.

## Boundaries and follow-up

- Owners/admins are operations users under the existing role model. Staff retain existing daily-order permissions. Fine-grained per-member delegation is not introduced.
- No catalogue/inventory exists in this repository. The template's `amount` is **unit price in naira**, not an order total; delivery fees default to zero. Review supplied descriptions/prices. Repeated external references group multiple items only if customer and delivery fields agree.
- Rider balances are all-time; a date filter reports period imports, accepted COD and verified remittances. Per-rider period performance, remittance-to-delivery allocation and overdue-remittance thresholds are follow-up work; aggregate partial/full settlement is supported now.
- Import batches, orders, import rows, pending collections and remittances are paginated. Pending collections are filtered in the database before pagination so reviewed records cannot hide older outstanding reviews.
- Rider coverage is state-based, with an explicit override; area filtering is supported on orders. Rider-assistant delegation, GPS, payroll and upstream Facebook/email connectors are not included.
- Imported prepaid claims remain unverified until an operations user confirms actual receipt. Over-collected amounts are kept as reported evidence but cannot be accepted beyond the canonical order balance; investigate and use explicit corrections/adjustments.
- Members referenced by historical rider ledgers cannot simply be deleted. Disable Active rider access on the Riders screen instead; this preserves balances and history while blocking rider actions. Reassign their active orders explicitly.
- Real Supabase Storage delivery and scheduler behavior require staging QA. Automated SQL tests use PGlite with auth/storage schema fixtures; browser tests use the repository's isolated component harness.

The next phase should harden rollout around real Storage/scheduler integration, per-rider performance reporting and operational alerts before adding source connectors.

## Verification and changed-file map

- `npm test`: 61 unit/database tests passed, including CSV/XLSX, 80/500/1,000-row batches, lease recovery, cross-business RLS, correction conflicts, assignment revisions, deactivation, zero/full/partial COD, remittance verification and business deletion.
- `npm run lint` and TypeScript checks passed.
- `npm run build -- --webpack` passed. Default Turbopack failed in this execution environment while attempting to bind a local CSS-processing port; the project build script is unchanged.
- Full browser run: 103/108 initially passed. The existing invitation-popup assertion was corrected to measure the popup wrapper (not its padded inner list), and the existing login page received missing `noindex,nofollow` metadata. Those failures plus a transient phone screenshot timeout were rerun with the new fulfilment screens: 10/10 passed on desktop and phone. No full-suite rerun after those targeted fixes was needed.

Database changes are in the single additive migration. Import domain parsing/types and server actions are under `src/lib/fulfilment/`; the worker is `scripts/import-worker.ts`; upload preparation is `src/app/api/imports/route.ts`. New pages and screens are under `src/app/fulfilment`, `src/app/rider` and `src/components/fulfilment`. Existing auth, invitation schema, navigation and Activity rendering were extended. Parsing dependencies and the worker command are recorded in `package.json`/lockfile; retention configuration is in `.env.example`. Test additions are `tests/imports.test.ts`, `tests/fulfilment.test.ts` and the fulfilment browser fixtures/spec.

## Import and rider feedback update

Apply `supabase/migrations/202610050002_fulfilment_feedback.sql` before deploying this UI update. It repairs warning-only completed batches, rejects retry when no retryable work exists, and adds authorized progress and rider history projections. The migration has been exercised against the SQL test database; it has not been applied to a live Supabase project.

Import history is available through the top-level import view switch. The selected import shows Upload → Check rows → Review & approve → Create orders, persisted counts and the next required action. Progress is fetched explicitly every five seconds while work is queued or running. Validation errors require correcting rows; review notes on successfully created orders do not offer retry. Dispatch filters collapse into one summary row.

“Order source” is a label such as WhatsApp, website or spreadsheet, not an automatic connection. Reuse the same source and external reference for the same upstream order to avoid duplicates. COD means cash on delivery; prepaid describes an expected prior payment and never confirms funds just because the file says so.

Riders explicitly refresh their assignment data without a page reload. Delivery updates use success/error toasts and named actions (Start delivery, Mark delivered, Report failed delivery, etc.). Delivered, returned and cancelled assignments appear in the paginated, read-only Completed view, scoped to that rider. Saving an update records the status and note; a delivered COD report also records actual cash for operations review.

Cash collected by the rider is reported, accepted by operations and later remitted to the business. Online checkout continues through the existing Kanti payment link and provider verification. Manual transfers directly to the business continue through manager payment confirmation. Neither direct transfers nor online payments should be included as rider-held cash. If no cash was received, the rider records zero and explains the payment route; operations verifies it separately. This avoids treating the same payment as both an online/direct payment and a rider collection.
