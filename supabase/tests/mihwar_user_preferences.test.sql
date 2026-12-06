begin;
select extensions.plan(6);

insert into public.mihwer_users(id)
values ('00000000-0000-4000-8000-00000000a110');
insert into public.user_preferences(
  owner_id, locale, time_zone, preferred_sleep_time, preferred_wake_time,
  prayer_city, prayer_country, prayer_method, asr_method,
  prayer_fajr_adjustment, prayer_asr_adjustment, prayer_isha_adjustment
) values (
  '00000000-0000-4000-8000-00000000a110', 'en', 'Europe/London', '22:30', '06:15',
  'London', 'United Kingdom', '3', 'hanafi', 1, 5, -2
);

select extensions.is(
  (select preferred_sleep_time from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a110'),
  '22:30'::time, 'preferred bedtime remains an account setting'
);
select extensions.is(
  (select preferred_wake_time from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a110'),
  '06:15'::time, 'preferred wake time remains an account setting'
);
select extensions.is(
  (select prayer_city from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a110'),
  'London', 'prayer city persists in account preferences'
);
select extensions.is(
  (select prayer_asr_adjustment from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a110'),
  5::smallint, 'an individual prayer adjustment persists'
);
select extensions.is(
  (select prayer_fajr_adjustment from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a110'),
  1::smallint, 'another prayer adjustment stays independent'
);
select extensions.throws_ok(
  $$update public.user_preferences set prayer_isha_adjustment = 121
    where owner_id = '00000000-0000-4000-8000-00000000a110'$$,
  '23514', null, 'out-of-range prayer adjustment is rejected'
);

select * from extensions.finish();
rollback;
