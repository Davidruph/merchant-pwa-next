# Weekly inactivity check-in emails

When a business has no recorded activity for 7 days, its owner gets one email asking whether anything is getting in the way, with a link to Help & Support. Supabase Cron calls `POST /api/internal/inactivity-nudges` daily at 09:00 Lagos time; the app sends through [Brevo](https://www.brevo.com) transactional email.

## Who receives it

- **Activity** means any audited member action: creating or editing orders, order items, customers, expenses, or team members/invitations. Payments by customers and page views do not count.
- Only the business **owner** is emailed, and only if their email is verified and **Notifications** is on in App Settings (it is on by default).
- New businesses are counted from their creation date, so a business set up and never used gets the email after a week.
- One email per quiet stretch. A business is eligible again only after new activity followed by another quiet week.

## Setup

1. Apply `supabase/migrations/202610260001_inactivity_nudges.sql`.
2. In Brevo, verify your sender (ideally authenticate the whole domain with its DKIM/DMARC records) and create an API key under **SMTP & API → API Keys**. If you restrict API keys to authorised IPs, Vercel's changing IPs will be blocked — leave that restriction off or the sends will fail with `401`.
3. Generate a secret with `openssl rand -hex 32`, then set these on the app host and redeploy:

| Variable              | Value                                                  |
| --------------------- | ------------------------------------------------------ |
| `NUDGE_WORKER_SECRET` | The generated secret                                   |
| `BREVO_API_KEY`       | Your Brevo API key (v3, starts with `xkeysib-`)        |
| `NUDGE_SENDER_EMAIL`  | A verified Brevo sender, e.g. `hello@getkanti.com`     |
| `NUDGE_SENDER_NAME`   | Optional, defaults to `Kanti`                          |
| `NUDGE_REPLY_TO`      | Optional: inbox for replies, e.g. `support@getkanti.com` |
| `NUDGE_IDLE_DAYS`     | `7` (3–90)                                             |
| `APP_URL`             | Production origin, used for links in the email         |

`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` must also be set (the import worker uses them too).

4. In Supabase Vault, add `kanti_nudge_worker_secret` with the same value as `NUDGE_WORKER_SECRET`. `kanti_app_url` is shared with the import worker.
5. With pg_cron and pg_net enabled, run [`supabase/ops/schedule-inactivity-nudges.sql`](../supabase/ops/schedule-inactivity-nudges.sql) in the SQL Editor.

## Behaviour and limits

- Each run claims up to 40 businesses and sends one at a time within a 45-second budget. Any backlog drains over following days.
- A rate limit, Brevo outage, rejected API key or network error stops the run and releases unsent claims for the next day. A permanent rejection (such as an invalid address) is not retried until the business becomes active and goes quiet again.
- Responses: `200` all sent, `401` secret mismatch, `503` missing configuration or a failed send. Check function logs and `net._http_response` as described in [the import worker guide](IMPORT_WORKER_SETUP.md#5-verify-an-actual-run).
- For a manual test, POST to the endpoint with `Authorization: Bearer <NUDGE_WORKER_SECRET>`. This sends real emails to every eligible owner.
- Pause with `select cron.unschedule('kanti-inactivity-nudges');`.
