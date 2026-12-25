create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated;
-- بديل محلي لإضافة http: يرد كما يرد خادم صَرح بحسب بريد الجلسة
create schema extensions; create type extensions.http_header as (field text, value text); create type extensions.http_request as (method text, uri text, headers extensions.http_header[], content_type text, content text);
create function extensions.http(r extensions.http_request) returns table (status int, content text) language sql as $$
  select case when (r.headers[1]).value like '%.good%' or (r.headers[1]).value like '%.none%' or (r.headers[1]).value like '%.gone%' or (r.headers[1]).value like '%.ice%' then 200 when (r.headers[1]).value like '%.down%' then 503 else 401 end,
    json_build_object('products', json_build_array(json_build_object('product_slug', 'khizana', 'status', 'lifetime'), json_build_object('product_slug', 'mihwer', 'status', case when (r.headers[1]).value like '%.good%' or (r.headers[1]).value like '%.ice%' then 'lifetime' when (r.headers[1]).value like '%.gone%' then 'revoked' else 'trial_not_started' end, 'frozen', (r.headers[1]).value like '%.ice%')))::text $$;
