begin;

select extensions.plan(7);
insert into public.mihwer_users(id) values
  ('00000000-0000-4000-8000-0000000a1401'),
  ('00000000-0000-4000-8000-0000000a1402');
insert into public.shopping_lists(id, owner_id, title) values
  ('00000000-0000-4000-8000-0000000a1411', '00000000-0000-4000-8000-0000000a1401', 'First'),
  ('00000000-0000-4000-8000-0000000a1412', '00000000-0000-4000-8000-0000000a1402', 'Second');
insert into public.shopping_items(id, owner_id, list_id, name) values
  ('00000000-0000-4000-8000-0000000a1421', '00000000-0000-4000-8000-0000000a1401', '00000000-0000-4000-8000-0000000a1411', 'Existing item');

select extensions.is(
  (select unit_price from public.shopping_items where id = '00000000-0000-4000-8000-0000000a1421'),
  null::numeric, 'existing items retain an unset price'
);
select extensions.throws_ok(
  $$update public.shopping_items set unit_price = 5 where id = '00000000-0000-4000-8000-0000000a1421'$$,
  '23514', null, 'a price requires a currency'
);
select extensions.throws_ok(
  $$update public.shopping_items set price_currency = 'SAR' where id = '00000000-0000-4000-8000-0000000a1421'$$,
  '23514', null, 'a currency requires a price'
);
select extensions.throws_ok(
  $$update public.shopping_items set unit_price = -1, price_currency = 'SAR' where id = '00000000-0000-4000-8000-0000000a1421'$$,
  '23514', null, 'negative prices are rejected'
);
select extensions.throws_ok(
  $$update public.shopping_items set unit_price = 1, price_currency = 'sar' where id = '00000000-0000-4000-8000-0000000a1421'$$,
  '23514', null, 'currency must use uppercase three-letter codes'
);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1401"}', true);
select public.start_own_trial();
update public.shopping_items set unit_price = 12.50, price_currency = 'SAR'
where id = '00000000-0000-4000-8000-0000000a1421';
select extensions.is(
  (select unit_price from public.shopping_items where id = '00000000-0000-4000-8000-0000000a1421'),
  12.50::numeric, 'the owner can save a price on the existing item'
);
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1402"}', true);
select public.start_own_trial();
select extensions.is(
  (select count(*)::integer from public.shopping_items where id = '00000000-0000-4000-8000-0000000a1421'),
  0, 'another owner cannot read the priced item'
);

select * from extensions.finish();
rollback;
