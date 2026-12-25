\set ON_ERROR_STOP on
\set QUIET on
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-00000000000a','a@x.io',now()),('00000000-0000-0000-0000-00000000000b','b@x.io',now()),('00000000-0000-0000-0000-0000000000ad','boss@x.io',now()),('00000000-0000-0000-0000-0000000000ae','Boss@x.io',null);
insert into mh.admins values ('boss@x.io');
create schema tt; create function tt.t(ok boolean, name text) returns text language plpgsql as $$ begin if ok is not true then raise exception 'FAIL %', name; end if; return 'ok ' || name; end $$;
create function tt.bad(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
grant usage on schema tt to authenticated, anon;
\t on
set role anon;
select tt.t(tt.bad('select mh_me()'), 'anon cannot call');
set role authenticated;
select tt.t(tt.bad('select mh_me()'), 'no session');
select tt.t(tt.bad('select * from mh.items'), 'tables closed');
select tt.t(tt.bad('select mh.is_admin(null)'), 'internal functions closed');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select tt.t(mh_me('iPhone', true) @> '{"admin":false,"plan":"trial","write":true}', 'new account gets a trial');
select tt.t(jsonb_array_length(mh_sync(0,'[{"id":"t1","kind":"task","data":{"t":"x"},"mtime":100},{"id":"t2","kind":"task","data":{},"mtime":100}]')->'items')=2, 'push then pull');
select tt.t(mh_sync(0,'[{"id":"t1","kind":"task","data":{"t":"old"},"mtime":50}]')->'items' @> '[{"id":"t1","data":{"t":"x"}}]', 'older write loses');
select tt.t(mh_sync(0,'[{"id":"t1","kind":"task","gone":true,"data":{"t":"z"},"mtime":200}]')->'items' @> '[{"id":"t1","gone":true,"data":{}}]', 'delete keeps no content');
select tt.t(tt.bad($q$select mh_sync(0,'[{"id":"zz1","kind":"evil","mtime":1}]')$q$), 'unknown kind refused');
select tt.t(tt.bad('select mh_admin_overview()') and tt.bad('select mh_admin_accounts()') and tt.bad($q$select mh_admin_code('',null,1)$q$) and tt.bad($q$select mh_admin_plan('00000000-0000-0000-0000-00000000000a','paid')$q$) and tt.bad('select mh_admin_notes()') and tt.bad('select mh_admin_codes()'), 'user cannot use admin');
select mh_feedback('idea', 5, 'hello');
select tt.t(tt.bad($q$select mh_push('https://evil.com/x','a','b')$q$), 'foreign push endpoint refused');
select mh_push('https://web.push.apple.com/x','a','b');
select mh_reminders(jsonb_build_array(jsonb_build_object('key','k1','at',now()-interval '1 minute','title','T','url','/#buy'),jsonb_build_object('key','k2','at',now()+interval '90 days','title','T'),jsonb_build_object('key','k3','at',now()+interval '1 day','title','T','url','https://evil')));
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select mh_me();
select tt.t(mh_sync(0)->'items' = '[]', 'users isolated');
select mh_sync(0,'[{"id":"t2","kind":"task","data":{"b":1},"mtime":999}]');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select tt.t(mh_sync(0)->'items' @> '[{"id":"t2","data":{}}]' and not mh_sync(0)->'items' @> '[{"id":"t2","data":{"b":1}}]', 'same id does not cross users');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ae';
select tt.t(tt.bad('select mh_admin_overview()'), 'unconfirmed admin email refused');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select tt.t(mh_me() = '{"admin":true}', 'admin sees panel only');
select tt.t((mh_admin_overview()->>'users')::int = 2 and mh_admin_overview()->'kinds' @> '{"task":2}', 'overview excludes admin');
select mh_admin_code('هدية', 30, 1) as c1 \gset
select mh_admin_code('دائم', null, 1) as c2 \gset
select tt.t(not mh_admin_codes()::text like '%'||:'c1'||'%', 'list never shows the code');
select tt.t(mh_admin_accounts('a@')->'n' = '1', 'search');
select tt.t(jsonb_array_length(mh_admin_notes()) = 1, 'notes');
reset role; update mh.accounts set trial_until = now() - interval '1 hour' where user_id = '00000000-0000-0000-0000-00000000000a';
select tt.t((select count(*) from mh.reminders) = 1, 'reminders filtered');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select tt.t(mh_sync(0,'[{"id":"t9","kind":"task","data":{},"mtime":1}]') @> '{"write":false}' and not mh_sync(0)->'items' @> '[{"id":"t9"}]', 'ended trial reads but does not write');
select tt.t(mh_redeem('WRONG') @> '{"why":"bad"}', 'wrong code');
select tt.t(mh_redeem(lower(replace(:'c1','-',' '))) @> '{"ok":true}', 'code accepted in any case');
select tt.t(mh_redeem(:'c1') @> '{"why":"used"}', 'code once');
select tt.t(mh_redeem(:'c2') @> '{"ok":true}' and mh_me()->'until' = 'null' and mh_me()->'write' = 'true', 'lifetime code');
do $$ begin for i in 1..8 loop perform mh_redeem('X'); end loop; end $$;
select tt.t(mh_redeem('X') @> '{"why":"wait"}', 'guessing limited');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select mh_admin_plan('00000000-0000-0000-0000-00000000000b', 'stopped');
select tt.t(tt.bad('select mh_delete_me()'), 'admin cannot self-delete');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select tt.t(mh_me() @> '{"plan":"stopped","write":false}' and mh_redeem(:'c1') @> '{"why":"stopped"}', 'stopped account');
select mh_delete_me();
reset role;
select tt.t(not exists(select 1 from mh.items where user_id = '00000000-0000-0000-0000-00000000000b'), 'delete removes everything');
