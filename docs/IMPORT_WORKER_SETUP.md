# Schedule imports with Supabase Cron

Supabase schedules the job; your deployed Next.js app runs the Node worker. You do not need a Supabase Edge Function or a separate worker server. This follows Supabase's [Cron HTTP scheduling](https://supabase.com/docs/guides/cron/quickstart) and [Vault secret pattern](https://supabase.com/docs/guides/functions/schedule-functions).

## 1. Apply the migrations

Apply the existing migrations in order, including:

- `supabase/migrations/202610040001_bulk_fulfilment.sql`
- `supabase/migrations/202610050001_import_worker_scheduling.sql`

The second adds a service-only RPC to release unfinished jobs safely. It does not activate a schedule automatically.

## 2. Configure and deploy the app

Generate a dedicated secret locally:

```sh
openssl rand -hex 32
```

Save it in your password manager. Add these production environment variables on your app host (for example Vercel → Project → Settings → Environment Variables):

| Variable                   | Value                                                        |
| -------------------------- | ------------------------------------------------------------ |
| `IMPORT_WORKER_SECRET`     | The generated secret                                         |
| `NEXT_PUBLIC_SUPABASE_URL` | Your existing Supabase project URL                           |
| `SUPABASE_SECRET_KEY`      | Your existing server-only Supabase secret/service credential |
| `IMPORT_RETENTION_DAYS`    | `14`                                                         |

Redeploy after saving the variables. The worker is `POST /api/internal/import-worker`, with `runtime=nodejs` and `maxDuration=60`. Ensure your host allows 60-second functions. On Vercel, this is an ordinary function invoked by Supabase; it does not use Vercel Cron. See [Vercel duration configuration](https://vercel.com/docs/functions/configuring-functions/duration).

Use the public production domain that serves this app. Preview deployment authentication can block Supabase's requests; use the production deployment or configure the host's protection deliberately. Never put the worker secret or service credential in `NEXT_PUBLIC_*` variables. Never send the Supabase service credential as the Cron request's bearer token.

## 3. Set the two Supabase Vault values

In your Supabase project's Vault, create:

| Secret name                  | Value                                                                         |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `kanti_app_url`              | Your production HTTPS origin, such as `https://getkanti.com` (no route/query) |
| `kanti_import_worker_secret` | Exactly the same value as `IMPORT_WORKER_SECRET`                              |

Use the Dashboard secret editor so real secrets never go into committed SQL. Rotation means updating both the app environment (and redeploying) and the Vault value. The scheduled SQL reads Vault on every invocation; it does not embed the token into the cron definition.

## 4. Enable and schedule

Enable **Cron / pg_cron** and **pg_net** in your Supabase project. Then open SQL Editor and run the contents of:

[`supabase/ops/schedule-import-worker.sql`](../supabase/ops/schedule-import-worker.sql)

This validates the Vault values and registers `kanti-order-imports` with `* * * * *` (every minute). Running the script again updates that named job instead of duplicating it. The request timeout is 65 seconds to allow the worker's shorter run to return. No SQL placeholders need editing once Vault is configured.

## 5. Verify an actual run

Upload the template from Fulfilment. Within the next minute, expect the batch to move from queued to processing and then awaiting review. Approve it; a following run creates orders. Large jobs may take multiple invocations.

Cron → Jobs → History shows whether dispatch succeeded. **It does not prove the HTTP worker succeeded.** Check responses in SQL Editor:

```sql
select id, status_code, timed_out, error_msg, created
from net._http_response
order by created desc
limit 20;
```

These are recent responses from all pg_net callers, not only this job. Inspect the corresponding request and app function logs when multiple integrations run. Do not copy authorization headers into logs or support tickets.

- `200`: worker finished this invocation; an empty queue is also successful.
- `401`: the host and Vault secrets do not match.
- `503`: missing configuration, a failed job or unavailable dependency; check function logs and the batch's safe error summary. Failed batches can be retried from Fulfilment.
- `404` / `405`: wrong domain/path or deployment missing the POST route.
- Timeout: check host execution settings and connectivity. A terminated worker's unfinished lease becomes recoverable after five minutes.

For a direct diagnostic call, POST with `Authorization: Bearer <IMPORT_WORKER_SECRET>` and an empty JSON object. No customer data or business ID is needed; the server claims authorized queued work.

## Pause or remove the schedule

Toggle the job inactive in Supabase Cron, or run:

```sql
select cron.unschedule('kanti-order-imports');
```

The hosted scheduler and Vault values have not been configured by the local code change. No production deployment or live migration was performed.
