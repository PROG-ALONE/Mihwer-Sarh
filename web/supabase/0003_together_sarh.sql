-- مِحوَر: العادات المشتركة، والربط بحساب صَرح.
-- الخصوصية: لا يرى الشريك إلا تسجيل العادات التي شاركها صاحبها بنفسه. لا مهام ولا مزاج ولا ملاحظات ولا صلاة ولا بريد.
begin;
create table mh.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 40),
  kind text not null default 'couple' check (kind in ('couple', 'group')),
  created_at timestamptz not null default now()
);
create table mh.members (
  id uuid primary key default gen_random_uuid(),
  circle uuid not null references mh.circles (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  nick text not null check (length(nick) between 1 and 30),
  joined_at timestamptz not null default now(),
  unique (circle, user_id)
);
create index on mh.members (user_id);
-- بصمة كود الدعوة فقط. ينتهي بعد 7 أيام ويُستعمل مرة واحدة
create table mh.invites (hash bytea primary key, circle uuid not null references mh.circles (id) on delete cascade, by_user uuid not null references auth.users (id) on delete cascade, until timestamptz not null default now() + interval '7 days');
create index on mh.invites (circle);
create index on mh.invites (by_user);
-- رقم العادة واحد عند الجميع، وتسجيل كل واحد يبقى في سجلاته هو
create table mh.shared (
  circle uuid not null references mh.circles (id) on delete cascade,
  habit text not null check (habit ~ '^[A-Za-z0-9]{2,40}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 3000),
  by_user uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (circle, habit)
);
create index on mh.shared (by_user);
create table mh.cheers (
  circle uuid not null references mh.circles (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  day date not null, emoji text not null check (emoji in ('👏', '❤️', '🔥', '💪', '🤲', '🌹')),
  at timestamptz not null default now(),
  primary key (circle, from_user, to_user, day)
);
create index on mh.cheers (to_user, day);
create index on mh.cheers (from_user);

alter table mh.accounts add column sarh_user uuid unique, add column sarh_at timestamptz, add column paid_by text not null default '' check (paid_by in ('', 'code', 'sarh', 'admin'));

-- أي تغيير للخطة من غير صَرح يلغي نسبتها إليه، فلا يسحبها استرجاع لاحق
create or replace function mh.plan_source() returns trigger language plpgsql set search_path = '' as $$
begin if (new.plan, new.paid_until) is distinct from (old.plan, old.paid_until) and new.paid_by = old.paid_by then new.paid_by := ''; end if; return new; end $$;
create trigger plan_source before update on mh.accounts for each row execute function mh.plan_source();

do $$ declare t text; begin
  foreach t in array array['circles', 'members', 'invites', 'shared', 'cheers'] loop
    execute format('alter table mh.%I enable row level security', t);
    execute format('revoke all on mh.%I from public, anon, authenticated', t);
  end loop; end $$;

-- ---------- أدوات ----------
create or replace function mh.new_code(n int) returns text language plpgsql volatile set search_path = '' as $$
declare abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()); c text := ''; i int;
begin for i in 0..31 loop continue when i % 16 in (6, 8); c := c || substr(abc, (get_byte(b, i) & 31) + 1, 1); exit when length(c) = n; end loop; return c; end $$;
create or replace function mh.writer() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := mh.uid(); begin if not mh.can_write(u) then raise exception 'read_only' using errcode = '42501'; end if; return u; end $$;
create or replace function mh.my_circle(p_circle uuid, u uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not exists (select 1 from mh.members where circle = p_circle and user_id = u) then raise exception 'not_member' using errcode = '42501'; end if; end $$;

-- ---------- العادات المشتركة ----------
create or replace function public.mh_circle_new(p_name text, p_kind text, p_nick text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.writer(); c uuid; begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  if (select count(*) from mh.members where user_id = u) >= 6 then return jsonb_build_object('ok', false, 'why', 'many'); end if;
  insert into mh.circles (name, kind) values (left(btrim(p_name), 40), p_kind) returning id into c;
  insert into mh.members (circle, user_id, nick) values (c, u, left(btrim(p_nick), 30));
  return jsonb_build_object('ok', true, 'id', c);
end $$;
create or replace function public.mh_circle_invite(p_circle uuid) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.writer(); c text := mh.new_code(8); begin
  perform mh.my_circle(p_circle, u);
  delete from mh.invites where circle = p_circle and by_user = u or until < now();
  insert into mh.invites (hash, circle, by_user) values (sha256(convert_to(c, 'UTF8')), p_circle, u);
  return substr(c, 1, 4) || '-' || substr(c, 5, 4);
end $$;
create or replace function public.mh_circle_join(p_code text, p_nick text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.writer(); v mh.invites; k text; h bytea := sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')); begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  if (select count(*) from mh.tries where user_id = u and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('ok', false, 'why', 'wait'); end if;
  insert into mh.tries (user_id) values (u);
  select * into v from mh.invites where hash = h and until > now() for update;
  if not found then return jsonb_build_object('ok', false, 'why', 'bad'); end if;
  select kind into k from mh.circles where id = v.circle for update;
  if exists (select 1 from mh.members where circle = v.circle and user_id = u) then return jsonb_build_object('ok', false, 'why', 'in'); end if;
  if (select count(*) from mh.members where circle = v.circle) >= (case k when 'couple' then 2 else 8 end) then return jsonb_build_object('ok', false, 'why', 'full'); end if;
  if (select count(*) from mh.members where user_id = u) >= 6 then return jsonb_build_object('ok', false, 'why', 'many'); end if;
  insert into mh.members (circle, user_id, nick) values (v.circle, u, left(btrim(p_nick), 30));
  delete from mh.invites where hash = h;
  return jsonb_build_object('ok', true, 'id', v.circle);
end $$;
-- الخروج يخفي تسجيلك عن الباقين فوراً، لأن القراءة لا تتم إلا لعضو حالي
create or replace function public.mh_circle_leave(p_circle uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); begin
  delete from mh.members where circle = p_circle and user_id = u; if not found then return; end if;
  delete from mh.cheers where circle = p_circle and u in (from_user, to_user); delete from mh.invites where circle = p_circle and by_user = u;
  delete from mh.circles c where c.id = p_circle and not exists (select 1 from mh.members m where m.circle = c.id);
end $$;
create or replace function public.mh_circle_share(p_circle uuid, p_habit text, p_data jsonb, p_on boolean default true) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.writer(); begin
  perform mh.my_circle(p_circle, u);
  if not p_on then delete from mh.shared where circle = p_circle and habit = p_habit and by_user = u; return; end if;
  if (select count(*) from mh.shared where circle = p_circle) >= 30 then raise exception 'too_many' using errcode = '54000'; end if;
  -- المشاركة لأول مرة أو تعديل صاحبها فقط
  insert into mh.shared as s (circle, habit, data, by_user) values (p_circle, p_habit, p_data, u) on conflict (circle, habit) do update set data = excluded.data where s.by_user = u or s.by_user is null;
end $$;
create or replace function public.mh_circles() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := mh.uid(); d date := mh.today() - 35; begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'kind', c.kind,
    'members', (select jsonb_agg(jsonb_build_object('id', m.id, 'nick', m.nick, 'me', m.user_id = u,
      'cheer', (select x.emoji from mh.cheers x where x.circle = c.id and x.from_user = u and x.to_user = m.user_id and x.day = mh.today()),
      'habits', coalesce((select jsonb_object_agg(s.habit, coalesce((select jsonb_object_agg(l.data ->> 'd', case when coalesce((l.data ->> 'skip')::boolean, false) then -1 else coalesce((l.data ->> 'v')::numeric, 0) end)
            from mh.items l where l.user_id = m.user_id and l.kind = 'log' and not l.gone and l.id >= 'l:' || s.habit || ':' || d and l.id <= 'l:' || s.habit || ':9'), '{}'::jsonb))
          from mh.shared s join mh.items h on h.user_id = m.user_id and h.id = s.habit and h.kind = 'habit' and not h.gone and h.data ->> 'sh' = c.id::text where s.circle = c.id), '{}'::jsonb)) order by m.joined_at, m.id)
      from mh.members m where m.circle = c.id),
    'shared', coalesce((select jsonb_agg(jsonb_build_object('id', s.habit, 'd', s.data, 'mine', s.by_user is not distinct from u) order by s.created_at) from mh.shared s where s.circle = c.id), '[]'::jsonb),
    'got', coalesce((select jsonb_agg(jsonb_build_object('nick', m.nick, 'e', x.emoji) order by x.at) from mh.cheers x join mh.members m on m.circle = x.circle and m.user_id = x.from_user where x.circle = c.id and x.to_user = u and x.day = mh.today()), '[]'::jsonb)) order by me.joined_at)
    from mh.members me join mh.circles c on c.id = me.circle where me.user_id = u), '[]'::jsonb);
end $$;
create or replace function public.mh_cheer(p_circle uuid, p_member uuid, p_emoji text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.writer(); t uuid; n text; begin
  perform mh.my_circle(p_circle, u); select user_id into t from mh.members where id = p_member and circle = p_circle and user_id <> u; if t is null then raise exception 'not_member' using errcode = '42501'; end if;
  select nick into n from mh.members where circle = p_circle and user_id = u;
  insert into mh.cheers (circle, from_user, to_user, day, emoji) values (p_circle, u, t, mh.today(), p_emoji) on conflict (circle, from_user, to_user, day) do update set emoji = excluded.emoji, at = now();
  -- إشعار واحد في اليوم مهما تكرر الضغط
  insert into mh.reminders (user_id, key, at, title, body, url) values (t, 'c:' || p_circle || ':' || u || ':' || mh.today(), now(), n || ' ' || p_emoji, 'يشجعك على عاداتكم المشتركة', '/#habits') on conflict do nothing;
end $$;
-- إعادة حساب المواعيد لا تمسح تشجيعاً لم يُرسل بعد
create or replace function public.mh_reminders(p_list jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid();
begin
  if not mh.can_write(u) then return; end if;
  if jsonb_typeof(p_list) <> 'array' or jsonb_array_length(p_list) > 400 then raise exception 'bad_list' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  delete from mh.reminders where user_id = u and ((sent_at is null and key not like 'c:%') or sent_at < now() - interval '3 days');
  insert into mh.reminders (user_id, key, at, title, body, url)
  select distinct on (e ->> 'key') u, e ->> 'key', (e ->> 'at')::timestamptz, left(e ->> 'title', 120), left(coalesce(e ->> 'body', ''), 200), coalesce(e ->> 'url', '/')
    from jsonb_array_elements(p_list) e where (e ->> 'at')::timestamptz between now() - interval '2 minutes' and now() + interval '60 days' and coalesce(e ->> 'url', '/') ~ '^/[#a-z]*$' and e ->> 'key' not like 'c:%'
  on conflict do nothing;
end $$;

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
    'vapid', (select c.pub from mh.push_conf c), 'sarh', a.sarh_user is not null);
end $$;

-- ---------- الربط بصَرح ----------
-- نسأل خادم صَرح نفسه عن ترخيص صاحب الجلسة. الرد 200 يعني أن صَرح تحقق من توقيعها، فنأخذ منها رقم الحساب. الجلسة لا تُحفظ.
create or replace function mh.sarh_ask(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; begin
  perform set_config('http.curlopt_timeout_ms', '7000', true);
  select h.status, h.content into r from extensions.http(('POST', 'https://skdnerwznbdvmzxofngv.supabase.co/functions/v1/sarh-licensing', array[('authorization', 'Bearer ' || p_token)::extensions.http_header], 'application/json', '{"action":"account"}')::extensions.http_request) h;
  if r.status <> 200 then return jsonb_build_object('status', r.status); end if;
  return jsonb_build_object('status', 200, 'body', r.content::jsonb);
exception when others then return jsonb_build_object('status', 0); end $$;
create or replace function public.mh_sarh_link(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mh.uid(); a mh.accounts; r jsonb; s uuid; st text; begin
  if p_token is null or length(p_token) > 8192 or p_token !~ '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' then return jsonb_build_object('ok', false, 'why', 'session'); end if;
  select * into a from mh.accounts where user_id = u; if not found or a.plan = 'stopped' then return jsonb_build_object('ok', false, 'why', 'stopped'); end if;
  if (select count(*) from mh.tries where user_id = u and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('ok', false, 'why', 'wait'); end if;
  insert into mh.tries (user_id) values (u);
  r := mh.sarh_ask(p_token);
  if (r ->> 'status')::int in (401, 403) then return jsonb_build_object('ok', false, 'why', 'session'); elsif (r ->> 'status')::int <> 200 then return jsonb_build_object('ok', false, 'why', 'net'); end if;
  begin s := (convert_from(decode(rpad(translate(split_part(p_token, '.', 2), '-_', '+/'), (ceil(length(split_part(p_token, '.', 2)) / 4.0) * 4)::int, '='), 'base64'), 'UTF8')::jsonb ->> 'sub')::uuid; exception when others then s := null; end;
  if s is null then return jsonb_build_object('ok', false, 'why', 'session'); end if;
  if a.sarh_user is not null and a.sarh_user <> s then return jsonb_build_object('ok', false, 'why', 'other'); end if;
  if exists (select 1 from mh.accounts where sarh_user = s and user_id <> u) then return jsonb_build_object('ok', false, 'why', 'taken'); end if;
  select e ->> 'status' into st from jsonb_array_elements(case when jsonb_typeof(r #> '{body,products}') = 'array' then r #> '{body,products}' else '[]'::jsonb end) e where e ->> 'product_slug' = 'mihwer' limit 1;
  update mh.accounts set sarh_user = s, sarh_at = now() where user_id = u;
  if st = 'lifetime' then
    update mh.accounts set plan = 'paid', paid_until = null, paid_by = 'sarh' where user_id = u and not (plan = 'paid' and paid_until is null);
  elsif a.paid_by = 'sarh' and st = 'revoked' then
    -- سحب صَرح الترخيص بعد استرجاع: يعود الحساب إلى تجربته المنتهية، وبياناته محفوظة
    update mh.accounts set plan = 'trial', paid_by = '' where user_id = u;
  end if;
  return jsonb_build_object('ok', true, 'licence', coalesce(st, 'none'), 'write', mh.can_write(u));
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure s, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'mh' or (n.nspname = 'public' and p.proname like 'mh\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop; end $$;
commit;
