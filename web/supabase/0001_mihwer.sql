-- مِحوَر: قاعدة النسخة الثالثة.
-- المبدأ: لا وصول مباشر إلى أي جدول. كل شيء عبر دوال تتحقق من صاحب الجلسة، وRLS مفعّل على كل الجداول بلا سياسات.
begin;
create schema if not exists mh;
revoke all on schema mh from public, anon, authenticated;

create table mh.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (length(name) <= 60),
  created_at timestamptz not null default now(),
  trial_until timestamptz not null default now() + interval '48 hours',
  plan text not null default 'trial' check (plan in ('trial', 'paid', 'stopped')),
  paid_until timestamptz,
  last_seen timestamptz not null default now(),
  installed_at timestamptz,
  platform text not null default '' check (length(platform) <= 20)
);
create index on mh.accounts (last_seen desc);

create sequence mh.rev;
-- سجل واحد لكل شيء يملكه المستخدم. الأحدث وقتاً يفوز لكل سجل على حدة.
create table mh.items (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (length(id) between 2 and 90),
  kind text not null check (kind in ('task', 'habit', 'log', 'goal', 'buy', 'sub', 'sleep', 'pray', 'pref')),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  gone boolean not null default false,
  mtime bigint not null,
  rev bigint not null,
  primary key (user_id, id)
);
create index on mh.items (user_id, rev);
create index on mh.items (kind) where not gone;

create table mh.days (day date not null, user_id uuid not null references auth.users (id) on delete cascade, primary key (day, user_id));
create index on mh.days (user_id);

create table mh.codes (
  id bigint generated always as identity primary key,
  hash bytea not null unique,
  hint text not null,
  label text not null default '' check (length(label) <= 80),
  days integer check (days between 1 and 3650),
  max_uses integer not null default 1 check (max_uses between 1 and 1000),
  uses integer not null default 0,
  created_at timestamptz not null default now(),
  disabled_at timestamptz
);
create table mh.code_uses (
  code_id bigint not null references mh.codes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (code_id, user_id)
);
create index on mh.code_uses (user_id);
create table mh.tries (user_id uuid not null references auth.users (id) on delete cascade, at timestamptz not null default now());
create index on mh.tries (user_id, at);

create table mh.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('idea', 'bug', 'praise')),
  stars smallint check (stars between 1 and 5),
  body text not null check (length(body) <= 2000),
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index on mh.feedback (user_id, created_at);

create table mh.push (
  endpoint text primary key check (length(endpoint) <= 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index on mh.push (user_id);
create table mh.reminders (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (length(key) <= 120),
  at timestamptz not null,
  title text not null check (length(title) <= 120),
  body text not null default '' check (length(body) <= 200),
  url text not null default '/' check (length(url) <= 60),
  sent_at timestamptz,
  primary key (user_id, key)
);
create index on mh.reminders (at) where sent_at is null;
-- صف واحد: عنوان خدمة الإرسال ومفتاحا VAPID، يُولَّدان عند التركيب ولا يُكتبان في المستودع
create table mh.push_conf (one boolean primary key default true check (one), url text not null, pub text, priv text);

create table mh.admins (email text primary key check (email = lower(email)));

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'mh' loop
    execute format('alter table mh.%I enable row level security', t);
    execute format('revoke all on mh.%I from public, anon, authenticated', t);
  end loop; end $$;

-- ---------- من أنا ----------
create or replace function mh.uid() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin if u is null then raise exception 'unauthenticated' using errcode = '42501'; end if; return u; end $$;

create or replace function mh.is_admin(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users x join mh.admins a on a.email = lower(x.email) where x.id = u and x.email_confirmed_at is not null);
$$;
create or replace function mh.can_write(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mh.accounts a where a.user_id = u and (
    (a.plan = 'trial' and a.trial_until > now()) or (a.plan = 'paid' and (a.paid_until is null or a.paid_until > now()))));
$$;
create or replace function mh.require_admin() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := mh.uid();
begin if not mh.is_admin(u) then raise exception 'forbidden' using errcode = '42501'; end if; return u; end $$;
create or replace function mh.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Baghdad')::date $$;

-- الأدمن لا يُنشأ له حساب مستخدم، فتفتح له اللوحة وحدها
create or replace function public.mh_me(p_platform text default '', p_installed boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); a mh.accounts;
begin
  if mh.is_admin(u) then return jsonb_build_object('admin', true); end if;
  insert into mh.accounts as x (user_id, name, platform, installed_at)
  select u, left(coalesce(nullif(z.raw_user_meta_data ->> 'full_name', ''), split_part(z.email, '@', 1), ''), 60), left(coalesce(p_platform, ''), 20), case when p_installed then now() end
    from auth.users z where z.id = u
  on conflict (user_id) do update set last_seen = now(), platform = excluded.platform, installed_at = coalesce(x.installed_at, excluded.installed_at)
  returning * into a;
  insert into mh.days values (mh.today(), u) on conflict do nothing;
  return jsonb_build_object('admin', false, 'name', a.name, 'plan', a.plan, 'write', mh.can_write(u), 'now', now(),
    'until', case a.plan when 'trial' then a.trial_until when 'paid' then a.paid_until end,
    'vapid', (select c.pub from mh.push_conf c));
end $$;

create or replace function public.mh_name(p_name text) returns void language sql security definer set search_path = '' as $$
  update mh.accounts set name = left(btrim(p_name), 60) where user_id = mh.uid();
$$;

-- ---------- المزامنة: ترسل الجديد وتستلم ما بعد آخر رقم ----------
create or replace function public.mh_sync(p_since bigint, p_items jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); ok boolean := mh.can_write(u); out jsonb; top bigint; n int;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then raise exception 'bad_items' using errcode = '22023'; end if;
  -- قفل لكل مستخدم، فتبقى الأرقام متتابعة ولا يفوت جهازاً تغيير
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  if ok and jsonb_array_length(p_items) > 0 then
    select count(*) into n from mh.items where user_id = u;
    if n > 80000 then raise exception 'too_many' using errcode = '54000'; end if;
    insert into mh.items as i (user_id, id, kind, data, gone, mtime, rev)
    select u, x ->> 'id', x ->> 'kind', case when coalesce((x ->> 'gone')::boolean, false) then '{}'::jsonb else coalesce(x -> 'data', '{}'::jsonb) end,
      coalesce((x ->> 'gone')::boolean, false), least((x ->> 'mtime')::bigint, (extract(epoch from now()) * 1000)::bigint + 300000), nextval('mh.rev')
    from (select distinct on (e ->> 'id') e as x from jsonb_array_elements(p_items) e order by e ->> 'id', (e ->> 'mtime')::bigint desc) s
    on conflict (user_id, id) do update set data = excluded.data, gone = excluded.gone, mtime = excluded.mtime, rev = excluded.rev
      where excluded.mtime >= i.mtime and excluded.kind = i.kind;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'data', r.data, 'gone', r.gone, 'mtime', r.mtime) order by r.rev), '[]'::jsonb), max(r.rev), count(*)
    into out, top, n from (select * from mh.items where user_id = u and rev > coalesce(p_since, 0) order by rev limit 1000) r;
  return jsonb_build_object('items', out, 'rev', coalesce(top, p_since, 0), 'more', n = 1000, 'write', ok);
end $$;

create or replace function public.mh_redeem(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); c mh.codes; h bytea := sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8'));
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  if (select count(*) from mh.tries where user_id = u and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('ok', false, 'why', 'wait'); end if;
  insert into mh.tries (user_id) values (u);
  if not exists (select 1 from mh.accounts where user_id = u and plan <> 'stopped') then return jsonb_build_object('ok', false, 'why', 'stopped'); end if;
  select * into c from mh.codes where hash = h for update;
  if not found or c.disabled_at is not null then return jsonb_build_object('ok', false, 'why', 'bad'); end if;
  if c.uses >= c.max_uses or exists (select 1 from mh.code_uses where code_id = c.id and user_id = u) then return jsonb_build_object('ok', false, 'why', 'used'); end if;
  insert into mh.code_uses (code_id, user_id) values (c.id, u);
  update mh.codes set uses = uses + 1 where id = c.id;
  -- كود محدد المدة لا ينقص اشتراكاً دائماً، ويُضاف إلى ما بقي
  update mh.accounts set paid_until = case when c.days is null or (plan = 'paid' and paid_until is null) then null
      else greatest(now(), case when plan = 'paid' then paid_until else now() end) + make_interval(days => c.days) end, plan = 'paid' where user_id = u;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.mh_feedback(p_kind text, p_stars int, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid();
begin
  if (select count(*) from mh.feedback where user_id = u and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many' using errcode = '54000'; end if;
  insert into mh.feedback (user_id, kind, stars, body) values (u, p_kind, p_stars, btrim(p_body));
end $$;

create or replace function public.mh_delete_me() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid();
begin if mh.is_admin(u) then raise exception 'forbidden' using errcode = '42501'; end if; delete from auth.users where id = u; end $$;

-- ---------- الإشعارات ----------
create or replace function public.mh_push(p_endpoint text, p_p256dh text, p_auth text, p_on boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid();
begin
  if not p_on then delete from mh.push where endpoint = p_endpoint and user_id = u; return; end if;
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|mozilla\.com|windows\.com)/' then raise exception 'bad_endpoint' using errcode = '22023'; end if;
  insert into mh.push (endpoint, user_id, p256dh, auth) values (p_endpoint, u, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from mh.push where user_id = u and endpoint not in (select endpoint from mh.push where user_id = u order by created_at desc limit 8);
end $$;

-- الجهاز يحسب مواعيد الأيام القادمة ويرسلها كاملة، فتحل محل ما لم يُرسل بعد
create or replace function public.mh_reminders(p_list jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid();
begin
  if not mh.can_write(u) then return; end if;
  if jsonb_typeof(p_list) <> 'array' or jsonb_array_length(p_list) > 400 then raise exception 'bad_list' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  delete from mh.reminders where user_id = u and (sent_at is null or sent_at < now() - interval '3 days');
  insert into mh.reminders (user_id, key, at, title, body, url)
  select distinct on (e ->> 'key') u, e ->> 'key', (e ->> 'at')::timestamptz, left(e ->> 'title', 120), left(coalesce(e ->> 'body', ''), 200), coalesce(e ->> 'url', '/')
    from jsonb_array_elements(p_list) e where (e ->> 'at')::timestamptz between now() - interval '2 minutes' and now() + interval '60 days' and coalesce(e ->> 'url', '/') ~ '^/[#a-z]*$'
  on conflict do nothing;
end $$;

-- ---------- الأدمن ----------
create or replace function public.mh_admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d date := mh.today();
begin
  perform mh.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from mh.accounts), 'users7', (select count(*) from mh.accounts where created_at > now() - interval '7 days'),
    'online', (select count(*) from mh.accounts where last_seen > now() - interval '3 minutes'),
    'today', (select count(*) from mh.days where day = d), 'week', (select count(distinct user_id) from mh.days where day > d - 7),
    'installed', (select count(*) from mh.accounts where installed_at is not null), 'push', (select count(distinct user_id) from mh.push),
    'trial', (select count(*) from mh.accounts where plan = 'trial' and trial_until > now()),
    'expired', (select count(*) from mh.accounts where (plan = 'trial' and trial_until <= now()) or (plan = 'paid' and paid_until <= now())),
    'paid', (select count(*) from mh.accounts where plan = 'paid' and (paid_until is null or paid_until > now())),
    'platforms', (select coalesce(jsonb_object_agg(p, n), '{}'::jsonb) from (select coalesce(nullif(platform, ''), '؟') p, count(*) n from mh.accounts group by 1) x),
    'kinds', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from mh.items where not gone group by 1) x),
    'stars', (select round(avg(stars), 1) from mh.feedback),
    'unseen', (select count(*) from mh.feedback where seen_at is null),
    'days', (select jsonb_agg(jsonb_build_object('d', g.day, 'act', (select count(*) from mh.days a where a.day = g.day),
      'new', (select count(*) from mh.accounts u where (u.created_at at time zone 'Asia/Baghdad')::date = g.day)) order by g.day) from (select d - i as day from generate_series(0, 13) i) g));
end $$;

create or replace function public.mh_admin_accounts(p_q text default '', p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(btrim(left(coalesce(p_q, ''), 80)));
begin
  perform mh.require_admin();
  return (with f as (select a.*, u.email from mh.accounts a join auth.users u on u.id = a.user_id
      where q = '' or strpos(lower(coalesce(u.email, '')), q) > 0 or strpos(lower(a.name), q) > 0)
    select jsonb_build_object('n', (select count(*) from f), 'rows', coalesce((select jsonb_agg(jsonb_build_object('id', r.user_id, 'name', r.name, 'email', r.email, 'joined', r.created_at,
      'seen', r.last_seen, 'online', r.last_seen > now() - interval '3 minutes', 'platform', r.platform, 'installed', r.installed_at is not null,
      'plan', case when r.plan = 'stopped' then 'stopped' when mh.can_write(r.user_id) then r.plan else 'expired' end,
      'until', case r.plan when 'trial' then r.trial_until else r.paid_until end) order by r.last_seen desc)
      from (select * from f order by last_seen desc limit 30 offset greatest(p_offset, 0)) r), '[]'::jsonb)));
end $$;

create or replace function public.mh_admin_plan(p_user uuid, p_plan text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform mh.require_admin();
  if p_plan = 'trial' then update mh.accounts set plan = 'trial', paid_until = null, trial_until = now() + interval '48 hours' where user_id = p_user;
  elsif p_plan in ('paid', 'stopped') then update mh.accounts set plan = p_plan, paid_until = null where user_id = p_user;
  else raise exception 'bad_plan' using errcode = '22023'; end if;
end $$;

-- الكود يظهر مرة واحدة هنا، ولا يُحفظ منه إلا بصمته وآخر 4 أحرف
create or replace function public.mh_admin_code(p_label text, p_days int, p_uses int) returns text language plpgsql security definer set search_path = '' as $$
declare abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()); c text := ''; i int;
begin
  perform mh.require_admin();
  for i in 0..31 loop continue when i % 16 in (6, 8); c := c || substr(abc, (get_byte(b, i) & 31) + 1, 1); exit when length(c) = 16; end loop;
  insert into mh.codes (hash, hint, label, days, max_uses) values (sha256(convert_to(c, 'UTF8')), right(c, 4), coalesce(btrim(p_label), ''), p_days, coalesce(p_uses, 1));
  return substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4) || '-' || substr(c, 13, 4);
end $$;
create or replace function public.mh_admin_codes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform mh.require_admin(); return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'hint', c.hint, 'label', c.label, 'days', c.days, 'max', c.max_uses, 'uses', c.uses, 'at', c.created_at, 'off', c.disabled_at is not null) order by c.id desc), '[]'::jsonb) from (select * from mh.codes order by id desc limit 200) c); end $$;
create or replace function public.mh_admin_code_off(p_id bigint, p_off boolean) returns void language plpgsql security definer set search_path = '' as $$
begin perform mh.require_admin(); update mh.codes set disabled_at = case when p_off then now() end where id = p_id; end $$;
create or replace function public.mh_admin_notes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform mh.require_admin(); return (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'kind', f.kind, 'stars', f.stars, 'body', f.body, 'at', f.created_at, 'seen', f.seen_at is not null, 'name', f.name) order by f.id desc), '[]'::jsonb)
  from (select x.*, a.name from mh.feedback x left join mh.accounts a on a.user_id = x.user_id order by x.id desc limit 60) f); end $$;
create or replace function public.mh_admin_note_seen(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin perform mh.require_admin(); update mh.feedback set seen_at = now() where id = p_id; end $$;

-- ---------- الصلاحيات ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure s, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'mh' or (n.nspname = 'public' and p.proname like 'mh\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop; end $$;
commit;
