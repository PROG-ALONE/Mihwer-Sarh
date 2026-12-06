# Phase B — RLS Matrix (isolated local stack)

Date: 2026-12-05
Environment: isolated local Supabase (`mihwer-isolated-test`, API `http://127.0.0.1:54331`).
Data: disposable test users only. No real data, migrations, or hosted settings were touched.

## Reproduction

```bash
# read URL + keys from the isolated stack into local-only env vars, then:
npx vitest run tests/integration
```

Required variables (see `.env.example`; values never committed):

- `MIHWAR_TEST_SUPABASE_URL`
- `MIHWAR_TEST_SUPABASE_ANON_KEY`
- `MIHWAR_TEST_SUPABASE_SERVICE_ROLE_KEY` (admin bootstrap for local tests only)

Suite: [tests/integration/rls-matrix.integration.test.ts](../../tests/integration/rls-matrix.integration.test.ts)
Result: 7/7 pass (plus 3/3 direct-client checks in `supabase-client.integration.test.ts`).

## Every exposed table

The suite enumerates all 56 public tables from the generated `src/types/database.ts`, then queries
`select=owner_id` for each as two different authenticated users.

| Category | Count | Result |
| --- | --- | --- |
| Public tables in the schema | 56 | enumerated |
| Tables with `owner_id` | 51 | probed |
| Accessible owner tables | 48 | all returned only the caller's `owner_id` |
| Private tables (privilege denied) | 3 | `sarh_identity_links`, `notification_outbox`, `idempotency_keys` |
| Tables without `owner_id` | 5 | skipped (not owner-scoped) |

No foreign row and no unexpected status appeared for either user. Table-level privileges and RLS
are both required to read; anonymous access was denied separately.

## Matrix (direct PostgREST/Storage, no BFF)

| Scope | Operation | Principal | Expected | Verified |
| --- | --- | --- | --- | --- |
| `public.tasks` | SELECT | anon | denied | pass (HTTP >= 400) |
| `public.tasks` | SELECT own | owner A | only A rows | pass |
| `public.tasks` | SELECT | user B | no A rows | pass |
| `public.tasks` | UPDATE A row | user B | 0 rows, A unchanged | pass |
| `public.tasks` | INSERT with `owner_id = A` | user B | denied (`403`) | pass |
| `public.sleep_records` | INSERT | A without consent | denied (`403`) | pass |
| `public.user_preferences` | UPSERT own | A | allowed | pass |
| `public.sleep_records` | INSERT after `health_data_consent_at` | A | allowed (`201`) | pass |
| `storage` `mihwer-private/<A>/…` | UPLOAD | A | allowed | pass |
| `storage` `mihwer-private/<A>/…` | DOWNLOAD | A | allowed | pass |
| `storage` `mihwer-private/<A>/…` | DOWNLOAD | B / anon | denied | pass |

## 48-hour boundary (D3 evidence)

Setup: service role moves the local test user's `user_access.trial_started_at` to 49 hours in the past.
`rpc/get_own_access_status` then reports `trial_expired`.

| Operation after expiry | Result | Verified |
| --- | --- | --- |
| SELECT own `tasks` | still allowed (row visible) | pass |
| INSERT own `tasks` | denied (`403`) | pass |
| DOWNLOAD own private object | still allowed | pass |
| UPLOAD new private object | denied | pass |

This matches the migration intent: `mihwer_private.read_user_id()` returns the principal when
`access_status = 'trial_expired'`, while all write policies and storage insert policies use
`mihwer_private.current_user_id()`, which returns `null` for expired trials. Reads are therefore
retained for expired accounts and writes are stopped.

Consequence for D3: the documented direct-read behavior is "reads persist, writes stop". No policy
migration is required to satisfy the current design. Any change to that behavior remains a separate
decision requiring its own approval.

## Notes

- Anonymous `tasks` reads were blocked because table privileges are revoked from `anon`; RLS alone is
  not the only layer.
- Health-data consent is enforced in the same policy as ownership, so consent removal immediately
  hides `activity_sessions`, `sleep_records`, and `meal_logs` rows.
- The storage guard policy is restrictive for the private bucket and scopes by the first path folder,
  which the tests exercise with two distinct owners.
