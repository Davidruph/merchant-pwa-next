# Business support

Apply `supabase/migrations/202609230005_support.sql` after the platform admin and activity pagination migrations, then deploy the app. No additional environment keys or external service is needed.

Businesses open **More → Help & Support**, expand **Report a problem**, and submit a category, subject and description. They can link one of their latest 100 orders; older order numbers can be described in the message. All current business teammates can read and reply to their business's reports. Removed teammates lose access. Support conversations are not private between an individual employee and Kanti.

Platform admins open **Admin dashboard → Support** (`/admin/support`). Existing platform allowlisting and authenticator MFA are required. Reports can be filtered by Open, In progress or Resolved. A report shows its business, reporter, description, linked order and conversation. Admins include a reply when setting a status, so the business receives context. Replying to a resolved report as a business reopens it.

Lists show 10 reports per page. Conversations show 20 replies per page, newest first. Return to Help & Support to check responses; email, push notifications, attachments and unread indicators are not implemented.

## Access and operations

- Tables have RLS enabled and no direct anonymous or authenticated privileges. Checked RPCs enforce membership on every business read/write and platform allowlist plus MFA on every admin operation.
- Linked orders must belong to the reporting business. A business cannot set its own ticket status, forge a reporter, or write an admin reply.
- Admin inbox views, report views and replies appear in platform Activity. Audit entries store identifiers and status, not message contents.
- Limits: 10 new reports per business per hour, 30 replies per actor per report per hour; subjects up to 120 characters and descriptions/replies up to 4,000. Database locks serialize limit checks.
- Support pages require authentication, use private/no-store headers and are excluded from public analytics and service-worker caching.
- Deleting a business also deletes its reports and messages. Deleting a linked order clears the link. Admin activity entries retain report IDs without conversation content.
- Support replies do not change payments, issue refunds or edit merchant records. Related payment review remains in the existing admin payment screen.

Validation: PostgreSQL tests exercise tenant isolation, order linking, MFA, revocation, pagination, limits and reopening; browser tests exercise reporting/reply/status flows on desktop and phone using transport doubles, plus anonymous access checks against the production server.
