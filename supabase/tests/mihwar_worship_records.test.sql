begin;

select extensions.plan(6);
insert into public.mihwer_users(id) values
  ('00000000-0000-4000-8000-0000000a1601'),
  ('00000000-0000-4000-8000-0000000a1602');
insert into public.journeys(id, owner_id, title, time_zone) values
  ('00000000-0000-4000-8000-0000000a1611', '00000000-0000-4000-8000-0000000a1601', 'Worship A', 'Asia/Riyadh'),
  ('00000000-0000-4000-8000-0000000a1612', '00000000-0000-4000-8000-0000000a1602', 'Worship B', 'Asia/Riyadh');
insert into public.user_preferences(owner_id, prayer_recording_consent_at) values
  ('00000000-0000-4000-8000-0000000a1601', now()),
  ('00000000-0000-4000-8000-0000000a1602', now());

select extensions.lives_ok(
  $$insert into public.prayer_records(owner_id, journey_id, local_date, time_zone, prayer_key, fard_units, target_fard)
    values ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'witr', 3, 3),
           ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'duha', 2, 2),
           ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'qiyam', 0, 2),
           ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'adhkar_morning', 1, 1),
           ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'adhkar_evening', 0, 1)$$,
  'voluntary worship and adhkar keys are accepted'
);
select extensions.throws_ok(
  $$insert into public.prayer_records(owner_id, journey_id, local_date, time_zone, prayer_key)
    values ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'unknown')$$,
  '23514', null, 'unknown worship keys remain rejected'
);
select extensions.throws_ok(
  $$insert into public.prayer_records(owner_id, journey_id, local_date, time_zone, prayer_key, fard_units, target_fard)
    values ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-02', 'Asia/Riyadh', 'witr', 5, 3)$$,
  '23514', null, 'performed units cannot exceed the target'
);
select extensions.throws_ok(
  $$insert into public.prayer_records(owner_id, journey_id, local_date, time_zone, prayer_key)
    values ('00000000-0000-4000-8000-0000000a1601', '00000000-0000-4000-8000-0000000a1611', '2026-12-01', 'Asia/Riyadh', 'witr')$$,
  '23505', null, 'one record per worship key and day'
);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1601"}', true);
select public.start_own_trial();
select extensions.is(
  (select count(*)::integer from public.prayer_records where local_date = '2026-12-01'),
  5, 'the owner reads their worship records'
);
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1602"}', true);
select public.start_own_trial();
select extensions.is(
  (select count(*)::integer from public.prayer_records),
  0, 'another owner cannot read worship records'
);

select * from extensions.finish();

rollback;
