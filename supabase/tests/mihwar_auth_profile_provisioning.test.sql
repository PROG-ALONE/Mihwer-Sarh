begin;
select extensions.plan(5);

insert into public.mihwer_users(id)
values ('00000000-0000-4000-8000-00000000a108');
insert into public.user_preferences(owner_id, locale, preferred_sleep_time, story_step)
values ('00000000-0000-4000-8000-00000000a108', 'en', '22:30', 5);

insert into auth.users(id, aud, role, email, encrypted_password, created_at, updated_at)
values
 ('00000000-0000-4000-8000-00000000a109', 'authenticated', 'authenticated', 'product-new@example.test', '', now(), now()),
 ('00000000-0000-4000-8000-00000000a108', 'authenticated', 'authenticated', 'product-existing@example.test', '', now(), now());

select extensions.is(
  (select count(*)::integer from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a109'),
  1, 'new Auth users receive the regular preferences resource'
);
select extensions.is(
  (select story_step from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a109'),
  null::smallint, 'new Auth users do not receive onboarding state'
);
select extensions.is(
  (select locale from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a109'),
  'ar', 'new preferences use the existing account defaults'
);
select extensions.is(
  (select locale from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a108'),
  'en', 'existing account preferences are preserved'
);
select extensions.is(
  (select preferred_sleep_time from public.user_preferences where owner_id = '00000000-0000-4000-8000-00000000a108'),
  '22:30'::time, 'existing sleep preference data is preserved'
);

select * from extensions.finish();
rollback;
