-- الصدارة: اسم يختاره المستخدم، ونسبة يومه ونقاطه وعدد ما أنجز. لا عناوين ولا عبادات ولا بريد. المشاركة اختيارية وتُسحب في أي وقت.
begin;
create table if not exists mh.board (
  user_id uuid primary key references auth.users (id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  name text not null check (length(name) between 2 and 24),
  hidden boolean not null default false,
  at timestamptz not null default now()
);
create table if not exists mh.board_days (
  day date not null, user_id uuid not null references mh.board (user_id) on delete cascade,
  pts smallint not null check (pts between 0 and 500), pct smallint not null check (pct between 0 and 100),
  tasks smallint not null default 0, habits smallint not null default 0, primary key (day, user_id)
);
create index if not exists board_days_user on mh.board_days (user_id);
alter table mh.board enable row level security; alter table mh.board_days enable row level security;
revoke all on mh.board, mh.board_days from public, anon, authenticated;

create or replace function public.mh_board_join(p_name text, p_on boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); n text := btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]\s]+', ' ', 'g')); begin
  if not p_on then delete from mh.board where user_id = u; return jsonb_build_object('ok', true); end if;
  if not mh.can_write(u) then raise exception 'read_only' using errcode = '42501'; end if;
  if length(n) not between 2 and 24 or n ~ '[<>@]|https?:|www\.|\d{6,}' then return jsonb_build_object('ok', false, 'why', 'name'); end if;
  if exists (select 1 from mh.board where lower(name) = lower(n) and user_id <> u) then return jsonb_build_object('ok', false, 'why', 'taken'); end if;
  insert into mh.board (user_id, name) values (u, n) on conflict (user_id) do update set name = excluded.name; return jsonb_build_object('ok', true, 'name', n);
end $$;

-- الجهاز يرسل نسبة أيامه الأخيرة ونقاطها، والخادم يعدّ المهام والعادات من السجلات نفسها ويحدّ النقاط بما تسمح به
create or replace function public.mh_board_push(p_days jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); begin
  if not mh.can_write(u) or not exists (select 1 from mh.board where user_id = u) then return; end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 8 then raise exception 'bad_days' using errcode = '22023'; end if;
  insert into mh.board_days as b (day, user_id, pts, pct, tasks, habits)
  select z.d, u, least(greatest(z.p, 0), least(t.n, 10) * 15 + least(h.n, 10) * 10 + 150), least(greatest(z.c, 0), 100), least(t.n, 200), least(h.n, 200)
  from (select distinct on (d) (e ->> 'd')::date d, (e ->> 'p')::numeric::int p, (e ->> 'c')::numeric::int c from jsonb_array_elements(p_days) e order by d) z
  cross join lateral (select count(*)::int n from mh.items i where i.user_id = u and i.kind = 'task' and not i.gone and i.data ->> 'd' = z.d::text and i.data ? 'done') t
  cross join lateral (select count(*)::int n from mh.items i where i.user_id = u and i.kind = 'log' and not i.gone and i.id like 'l:%:' || z.d::text and coalesce((i.data ->> 'v')::numeric, 0) > 0) h
  where z.d between mh.today() - 7 and mh.today() + 1
  on conflict (day, user_id) do update set pts = excluded.pts, pct = excluded.pct, tasks = excluded.tasks, habits = excluded.habits;
end $$;

create or replace function public.mh_board(p_span text default 'day', p_day date default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := mh.uid(); d date := least(greatest(coalesce(p_day, mh.today()), mh.today() - 1), mh.today() + 1); a date := d - case p_span when 'week' then 6 when 'month' then 29 else 0 end; begin
  return (with s as (select b.user_id, b.name, b.hidden, sum(x.pts)::int pts, round(avg(x.pct))::int pct, sum(x.tasks)::int tasks, sum(x.habits)::int habits, count(*)::int days from mh.board b join mh.board_days x on x.user_id = b.user_id where x.day between a and d group by 1, 2, 3),
    r as (select s.*, rank() over (order by pts desc, pct desc) n from s where not hidden and pts > 0)
    select jsonb_build_object('n', (select count(*) from r), 'rows', coalesce((select jsonb_agg(jsonb_build_object('n', q.n, 'name', q.name, 'pts', q.pts, 'pct', q.pct, 'tasks', q.tasks, 'habits', q.habits, 'days', q.days, 'me', q.user_id = u) order by q.n, q.name) from (select * from r order by n, name limit 100) q), '[]'::jsonb),
      'me', (select jsonb_build_object('name', b.name, 'hidden', b.hidden, 'n', (select r.n from r where r.user_id = u)) from mh.board b where b.user_id = u)));
end $$;

create or replace function public.mh_admin_board() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform mh.require_admin(); return (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'name', z.name, 'hidden', z.hidden, 'pts', z.pts) order by z.pts desc), '[]'::jsonb) from (select b.id, b.name, b.hidden, coalesce((select sum(x.pts) from mh.board_days x where x.user_id = b.user_id and x.day > mh.today() - 7), 0) pts from mh.board b order by 4 desc limit 200) z); end $$;
create or replace function public.mh_admin_board_hide(p_id uuid, p_off boolean) returns void language plpgsql security definer set search_path = '' as $$
begin perform mh.require_admin(); update mh.board set hidden = p_off where id = p_id; end $$;
create or replace function public.mh_admin_stars() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform mh.require_admin(); return (select jsonb_build_object('n', count(*), 'avg', round(avg(stars), 1), 'by', (select jsonb_object_agg(s, n) from (select stars s, count(*) n from mh.feedback group by 1) q), 'kinds', (select jsonb_object_agg(kind, n) from (select kind, count(*) n from mh.feedback group by 1) q)) from mh.feedback); end $$;

-- صاحب الإدارة يستعمل التطبيق بحسابه نفسه
create or replace function mh.can_write(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select mh.is_admin(u) or exists (select 1 from mh.accounts a where a.user_id = u and (
    (a.plan = 'trial' and a.trial_until > now()) or (a.plan = 'paid' and (a.paid_until is null or a.paid_until > now()))));
$$;
do $$ declare d text := pg_get_functiondef('public.mh_me(text,boolean)'::regprocedure); a text := 'return jsonb_build_object(''admin'', true);'; f record; begin
  if position('''admin'', true, ''name''' in d) = 0 then
    if position(a in d) = 0 then raise exception 'mh_me changed'; end if;
    execute replace(d, a, 'return jsonb_build_object(''admin'', true, ''name'', ''صَرح'', ''plan'', ''paid'', ''write'', true, ''until'', null, ''vapid'', (select c.pub from mh.push_conf c));'); end if;
  for f in select p.oid::regprocedure s, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'mh' or (n.nspname = 'public' and p.proname like 'mh\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop; end $$;
commit;
