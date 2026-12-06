begin;

-- Live daily tracker: purchases (scheduled shopping lists), checklist items and
-- subscription metadata. Additive only; existing rows remain valid.

alter table public.shopping_lists
  add column if not exists purchase_date date,
  add column if not exists vendor text,
  add column if not exists notes text,
  add column if not exists amount numeric(14,2),
  add column if not exists currency char(3),
  add column if not exists purchase_status text not null default 'planned';

alter table public.shopping_lists
  drop constraint if exists shopping_lists_amount_valid,
  drop constraint if exists shopping_lists_currency_valid,
  drop constraint if exists shopping_lists_purchase_status_valid;

alter table public.shopping_lists
  add constraint shopping_lists_amount_valid check (amount is null or amount >= 0),
  add constraint shopping_lists_currency_valid check (currency is null or currency ~ '^[A-Z]{3}$'),
  add constraint shopping_lists_purchase_status_valid check (purchase_status in ('planned', 'completed', 'cancelled'));

alter table public.subscriptions
  add column if not exists provider text,
  add column if not exists start_date date,
  add column if not exists notes text;

alter table public.tasks
  add column if not exists subscription_id uuid,
  add column if not exists shopping_list_id uuid;

alter table public.tasks
  drop constraint if exists tasks_subscription_link,
  drop constraint if exists tasks_shopping_list_link;

alter table public.tasks
  add constraint tasks_subscription_link
    foreign key (owner_id, subscription_id) references public.subscriptions(owner_id, id) on delete restrict,
  add constraint tasks_shopping_list_link
    foreign key (owner_id, shopping_list_id) references public.shopping_lists(owner_id, id) on delete restrict;

create table if not exists public.purchase_checklist_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.mihwer_users(id) on delete restrict,
  shopping_list_id uuid not null,
  title text not null check (length(trim(title)) between 1 and 200),
  position integer not null default 0 check (position >= 0),
  completed_at timestamptz,
  deleted_at timestamptz,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, shopping_list_id) references public.shopping_lists(owner_id, id) on delete cascade
);

create index if not exists purchase_checklist_owner_list
  on public.purchase_checklist_items(owner_id, shopping_list_id, position);
create index if not exists tasks_owner_subscription
  on public.tasks(owner_id, subscription_id)
  where subscription_id is not null and deleted_at is null;
create index if not exists tasks_owner_shopping_list
  on public.tasks(owner_id, shopping_list_id)
  where shopping_list_id is not null and deleted_at is null;
create index if not exists subscriptions_owner_due
  on public.subscriptions(owner_id, next_due_date)
  where deleted_at is null;

alter table public.purchase_checklist_items enable row level security;
alter table public.purchase_checklist_items force row level security;
revoke all on table public.purchase_checklist_items from public, anon, authenticated;
grant select, insert, update, delete on table public.purchase_checklist_items to authenticated;

create policy purchase_checklist_select_own on public.purchase_checklist_items
  for select to authenticated using (owner_id = mihwer_private.current_user_id());
create policy purchase_checklist_insert_own on public.purchase_checklist_items
  for insert to authenticated with check (owner_id = mihwer_private.current_user_id());
create policy purchase_checklist_update_own on public.purchase_checklist_items
  for update to authenticated
  using (owner_id = mihwer_private.current_user_id())
  with check (owner_id = mihwer_private.current_user_id());
create policy purchase_checklist_delete_own on public.purchase_checklist_items
  for delete to authenticated using (owner_id = mihwer_private.current_user_id());

create trigger purchase_checklist_touch_version
  before update on public.purchase_checklist_items
  for each row execute function mihwer_private.touch_version();
create trigger purchase_checklist_audit
  after insert or update or delete on public.purchase_checklist_items
  for each row execute function mihwer_private.append_audit_event();

commit;
