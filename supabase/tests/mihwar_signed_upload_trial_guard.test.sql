begin;

set local search_path = public, extensions;
select extensions.plan(12);

insert into public.mihwer_users(id) values ('00000000-0000-4000-8000-000000000701');
insert into public.user_access(owner_id, trial_started_at)
values ('00000000-0000-4000-8000-000000000701', statement_timestamp());

set local role service_role;
select extensions.lives_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/active.txt')$$,
  'privileged transport permits a private object during an active trial'
);
select extensions.throws_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', 'invalid-owner/file.txt')$$,
  '42501', 'forbidden',
  'privileged transport cannot use a malformed owner folder'
);
select extensions.throws_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000799/file.txt')$$,
  '42501', 'forbidden',
  'an unknown principal cannot obtain write access through a privileged transport'
);

reset role;
update public.user_access
set trial_started_at = statement_timestamp() - interval '48 hours'
where owner_id = '00000000-0000-4000-8000-000000000701';
set local role service_role;
select extensions.throws_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/expired.txt')$$,
  '42501', 'forbidden',
  'privileged upload is rejected exactly at the 48-hour boundary'
);
select extensions.throws_ok(
  $$update storage.objects set metadata = '{"size":42}'::jsonb
    where bucket_id = 'mihwer-private'
      and name = '00000000-0000-4000-8000-000000000701/active.txt'$$,
  '42501', 'forbidden',
  'privileged content updates are rejected after expiry'
);
select extensions.lives_ok(
  $$update storage.objects set last_accessed_at = statement_timestamp()
    where bucket_id = 'mihwer-private'
      and name = '00000000-0000-4000-8000-000000000701/active.txt'$$,
  'internal read bookkeeping remains available after expiry'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000701"}',
  true
);
select extensions.is(
  (select count(*)::integer from storage.objects
   where bucket_id = 'mihwer-private' and name = '00000000-0000-4000-8000-000000000701/active.txt'),
  1,
  'expired users can still read their existing object metadata'
);

reset role;
update public.user_access set activated_until = statement_timestamp() + interval '1 hour'
where owner_id = '00000000-0000-4000-8000-000000000701';
set local role service_role;
select extensions.lives_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/activated.txt')$$,
  'an existing valid activation retains its upload permission'
);

reset role;
insert into public.sarh_linked_access(owner_id, sarh_user_id, status, trial_started_at, verified_at, verified_until)
values ('00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000702',
  'trial_active', statement_timestamp(), statement_timestamp(), statement_timestamp() + interval '90 seconds');
set local role service_role;
select extensions.lives_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/linked-active.txt')$$,
  'a fresh active SARH snapshot permits an upload'
);

reset role;
update public.sarh_linked_access set trial_started_at = statement_timestamp() - interval '48 hours'
where owner_id = '00000000-0000-4000-8000-000000000701';
set local role service_role;
select extensions.throws_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/linked-expired.txt')$$,
  '42501', 'forbidden',
  'an expired SARH snapshot prevents privileged upload despite independent activation'
);

reset role;
update public.sarh_linked_access
set trial_started_at = statement_timestamp(), verified_until = statement_timestamp()
where owner_id = '00000000-0000-4000-8000-000000000701';
set local role service_role;
select extensions.throws_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/stale-snapshot.txt')$$,
  '42501', 'forbidden',
  'a stale SARH verification cannot authorize privileged upload'
);

reset role;
update public.sarh_linked_access set status = 'revoked', verified_until = statement_timestamp() + interval '90 seconds'
where owner_id = '00000000-0000-4000-8000-000000000701';
set local role service_role;
select extensions.throws_ok(
  $$insert into storage.objects(bucket_id, name)
    values ('mihwer-private', '00000000-0000-4000-8000-000000000701/revoked.txt')$$,
  '42501', 'forbidden',
  'revocation retains precedence over an independent activation'
);

rollback;
