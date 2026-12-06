begin;

set local search_path = public, extensions;
select extensions.plan(8);

insert into public.mihwer_users(id) values
  ('00000000-0000-4000-8000-0000000a1401'),
  ('00000000-0000-4000-8000-0000000a1402');
insert into public.shopping_lists(owner_id, id, title, purchase_date, amount, currency, purchase_status)
values
  ('00000000-0000-4000-8000-0000000a1401', '00000000-0000-4000-8000-0000000a1411', 'Desk setup', '2026-11-22', 300, 'SAR', 'planned'),
  ('00000000-0000-4000-8000-0000000a1402', '00000000-0000-4000-8000-0000000a1412', 'Other purchase', '2026-11-22', 50, 'SAR', 'planned');
insert into public.purchase_checklist_items(owner_id, id, shopping_list_id, title, position)
values
  ('00000000-0000-4000-8000-0000000a1402', '00000000-0000-4000-8000-0000000a1422',
   '00000000-0000-4000-8000-0000000a1412', 'Other item', 0);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1401"}', true);
select public.start_own_trial();

insert into public.purchase_checklist_items(owner_id, id, shopping_list_id, title, position)
values
  ('00000000-0000-4000-8000-0000000a1401', '00000000-0000-4000-8000-0000000a1421',
   '00000000-0000-4000-8000-0000000a1411', 'Desk', 0);

select extensions.is(
  (select count(*)::integer from public.purchase_checklist_items),
  1,
  'a user sees only their own checklist items');

select extensions.throws_ok(
  $$insert into public.purchase_checklist_items(owner_id, id, shopping_list_id, title, position)
    values ('00000000-0000-4000-8000-0000000a1402', '00000000-0000-4000-8000-0000000a1423',
      '00000000-0000-4000-8000-0000000a1412', 'Forged owner', 0)$$,
  '42501',
  null,
  'a user cannot insert a checklist item for another user');

select extensions.throws_ok(
  $$insert into public.purchase_checklist_items(owner_id, id, shopping_list_id, title, position)
    values ('00000000-0000-4000-8000-0000000a1401', '00000000-0000-4000-8000-0000000a1423',
      '00000000-0000-4000-8000-0000000a1412', 'Wrong purchase', 0)$$,
  '23503',
  null,
  'a checklist item must belong to a purchase owned by the same user');

select extensions.throws_ok(
  $$insert into public.purchase_checklist_items(owner_id, id, shopping_list_id, title, position)
    values ('00000000-0000-4000-8000-0000000a1401', '00000000-0000-4000-8000-0000000a1421',
      '00000000-0000-4000-8000-0000000a1411', 'Duplicate id', 1)$$,
  '23505',
  null,
  'stable ids cannot be duplicated');

insert into public.purchase_checklist_items(owner_id, id, shopping_list_id, title, position)
values
  ('00000000-0000-4000-8000-0000000a1401', '00000000-0000-4000-8000-0000000a1424',
   '00000000-0000-4000-8000-0000000a1411', 'Chair', 1);

select extensions.is(
  (select count(*)::integer from public.purchase_checklist_items
    where shopping_list_id = '00000000-0000-4000-8000-0000000a1411'),
  2,
  'distinct checklist items are stored separately without title deduplication');

update public.purchase_checklist_items
  set completed_at = '2026-11-22T09:00:00Z'
  where id = '00000000-0000-4000-8000-0000000a1421';

select extensions.is(
  (select version from public.purchase_checklist_items where id = '00000000-0000-4000-8000-0000000a1421'),
  2,
  'completing an item increments its version through the source trigger');

update public.purchase_checklist_items
  set completed_at = '2026-11-22T09:00:00Z'
  where id = '00000000-0000-4000-8000-0000000a1422';

select set_config('request.jwt.claims',
  '{"role":"authenticated","mihwer_user_id":"00000000-0000-4000-8000-0000000a1402"}', true);

select extensions.is(
  (select completed_at from public.purchase_checklist_items
    where id = '00000000-0000-4000-8000-0000000a1422'),
  null::timestamptz,
  'a user cannot update another user checklist item');

select extensions.ok(
  has_table_privilege('authenticated', 'public.purchase_checklist_items', 'SELECT')
  and has_table_privilege('authenticated', 'public.purchase_checklist_items', 'INSERT')
  and not has_table_privilege('anon', 'public.purchase_checklist_items', 'SELECT'),
  'only authenticated requests receive checklist privileges');

rollback;
