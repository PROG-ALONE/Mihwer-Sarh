#!/bin/bash
# سنة كاملة لآلاف المستخدمين بالدوال الحقيقية: كل يوم مزامنة مستقلة لكل مستخدم. tests/load.sh [مستخدمون] [أيام]
cd "$(dirname "$0")/.."; export PGUSER=postgres PGHOST=${PGHOST:-/tmp} PGPORT=${PGPORT:-5599}; N=${1:-3000}; D=${2:-365}; J=${3:-2}; DB=mhload; Q="psql -qAt -d $DB -v ON_ERROR_STOP=1"
dropdb --if-exists $DB; createdb $DB; psql -qd $DB -f tests/stub.sql >/dev/null 2>&1; for f in supabase/0001*.sql supabase/0003*.sql supabase/0004*.sql supabase/0005*.sql; do $Q -f $f || exit 1; done
$Q <<SQL
insert into auth.users (id, email, email_confirmed_at) select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, 'u' || i || '@load.test', now() from generate_series(1, $N) i; insert into auth.users (email, email_confirmed_at) values ('boss@load.test', now()); insert into mh.admins values ('boss@load.test');
create schema t; create function t.u(i int) returns uuid language sql immutable as \$\$ select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid \$\$;
create function t.r(i int, d int, k int) returns int language sql immutable as \$\$ select abs(hashint8(i::bigint * 1000003 + d * 977 + k)) % 100 \$\$; create table t.lat (d int, ms real);
-- سنة مستخدم واحد: العادات والصلاة والنوم والمهام والأهداف، بجهاز واحد يرسل يوماً يوماً
create procedure t.year(i int, days int) language plpgsql as \$\$ declare d int; dd date; mt bigint; rev bigint := 0; o jsonb; p jsonb; t0 timestamptz; lazy int := 40 + t.r(i, 0, 99) % 55; begin
  perform set_config('request.jwt.claim.sub', t.u(i)::text, false); perform public.mh_me('android', i % 3 = 0); update mh.accounts set plan = 'paid' where user_id = t.u(i);
  o := public.mh_sync(0, jsonb_build_array(jsonb_build_object('id','pref','kind','pref','mtime',1,'data',jsonb_build_object('city','بغداد','who',jsonb_build_object('g','m','y',1990))), jsonb_build_object('id','h1','kind','habit','mtime',1,'data',jsonb_build_object('t','قراءة','e','📗','c','#2FA7A0','goal',10,'unit','صفحة','o',1)), jsonb_build_object('id','h2','kind','habit','mtime',1,'data',jsonb_build_object('t','ماء','e','💧','c','#4C7FC4','goal',8,'unit','كوب','o',2)), jsonb_build_object('id','h3','kind','habit','mtime',1,'data',jsonb_build_object('t','مشي','e','🚶','c','#D98A2B','goal',1,'o',3)), jsonb_build_object('id','g1','kind','goal','mtime',1,'data',jsonb_build_object('y',2026,'t','12 كتاباً','e','📚','a',0,'b',11,'val',12,'steps','[]'::jsonb)))); rev := (o->>'rev')::bigint;
  for d in 1..days loop if t.r(i, d, 0) >= lazy then continue; end if; dd := date '2025-12-25' + d; mt := 1700000000000 + d * 86400000::bigint; p := '[]';
    for k in 1..3 loop if t.r(i, d, k) < 75 then p := p || jsonb_build_object('id', 'l:h' || k || ':' || dd, 'kind','log','mtime',mt,'data',jsonb_build_object('h','h' || k,'d',dd,'v',1 + t.r(i,d,k) % 10,'at',mt)); end if; end loop;
    p := p || jsonb_build_object('id','p:' || dd,'kind','pray','mtime',mt,'data',jsonb_build_object('d',dd,'x',jsonb_build_object('f',mt,'d',mt,'a',mt,'m',mt,'i',mt))); if t.r(i, d, 5) < 50 then p := p || jsonb_build_object('id','s:' || dd,'kind','sleep','mtime',mt,'data',jsonb_build_object('d',dd,'bed',mt,'wake',mt + 25200000)); end if; if t.r(i, d, 6) < 40 then p := p || jsonb_build_object('id','t' || d,'kind','task','mtime',mt,'data',jsonb_build_object('t','مهمة ' || i || ' يوم ' || d,'d',dd,'p',2,'o',mt,'done',mt)); end if;
    t0 := clock_timestamp(); o := public.mh_sync(rev, p); if i % 50 = 0 then insert into t.lat values (d, extract(epoch from clock_timestamp() - t0) * 1000); end if;
    if jsonb_array_length(o->'items') <> jsonb_array_length(p) then raise exception 'فقد: مستخدم % يوم %', i, d; end if; rev := (o->>'rev')::bigint; insert into mh.days values (dd, t.u(i)) on conflict do nothing; end loop; end \$\$;
SQL
S=$(date +%s); for j in $(seq 1 $J); do seq $j $J $N | awk -v d=$D '{print "call t.year("$1","d");"}' | $Q & done; wait; echo "مدة المحاكاة: $(($(date +%s)-S)) ثانية"
$Q -c "vacuum analyze" ; psql -d $DB -v days=$D -f tests/load.sql 2>&1 | grep -E "ok |FAIL|ERROR|::"
cat > /tmp/pb.sql <<'P'
\set i random(1, :n)
select set_config('request.jwt.claim.sub', t.u(:i)::text, false);
select length(public.mh_sync(9000000000, jsonb_build_array(jsonb_build_object('id','l:h1:2026-12-25','kind','log','mtime',(extract(epoch from clock_timestamp())*1000)::bigint,'data',jsonb_build_object('h','h1','d','2026-12-25','v',3))))::text);
P
echo "50 جهازاً معاً:"; pgbench -n -c 50 -j 2 -T 15 -D n=$N -f /tmp/pb.sql $DB 2>&1 | grep -E "latency average|tps|failed"
