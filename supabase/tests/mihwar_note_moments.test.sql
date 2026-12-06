begin;

select extensions.plan(5);
insert into public.mihwer_users(id) values
  ('00000000-0000-4000-8000-0000000a1501'),
  ('00000000-0000-4000-8000-0000000a1502');

select extensions.lives_ok(
  $$insert into public.notes(owner_id, kind, body, note_date)
    values ('00000000-0000-4000-8000-0000000a1501', 'moment', 'A moment', '2026-11-27')$$,
  'a moment can be stored in notes with its date'
);
select extensions.throws_ok(
  $$insert into public.notes(owner_id, kind, body)
    values ('00000000-0000-4000-8000-0000000a1501', 'moment', 'No date')$$,
  '23514', null, 'a moment requires a date'
);
select extensions.lives_ok(
  $$insert into public.notes(owner_id, kind, body)
    values ('00000000-0000-4000-8000-0000000a1501', 'note', 'Undated note')$$,
  'existing undated notes remain valid'
);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1501"}', true);
select public.start_own_trial();
select extensions.is(
  (select count(*)::integer from public.notes where kind = 'moment' and body = 'A moment'),
  1, 'the owner can read the moment'
);
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1502"}', true);
select public.start_own_trial();
select extensions.is(
  (select count(*)::integer from public.notes where kind = 'moment' and body = 'A moment'),
  0, 'another owner cannot read the moment'
);

select * from extensions.finish();
rollback;
