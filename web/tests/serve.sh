#!/bin/bash
# يبني نسخة الاختبار ويشغّل الخادمين: 8200 للقاعدة و4180 للتطبيق
cd "$(dirname "$0")/.."; export PGUSER=postgres PGHOST=/tmp PGPORT=5599; pkill -f tests/mock.mjs; pkill -f 'port 4180'; sleep .5
dropdb --if-exists mhsim; createdb mhsim; psql -qd mhsim -f tests/stub.sql 2>/dev/null; psql -qd mhsim -v ON_ERROR_STOP=1 -f supabase/0001_mihwer.sql -f supabase/0003_together_sarh.sql -f supabase/0004_frozen.sql -f supabase/0005_board.sql; psql -qd mhsim -c "insert into mh.admins values ('boss@test.io')"
GUIDE=1 VITE_SUPABASE_URL=http://127.0.0.1:8200 VITE_SUPABASE_KEY=test npx vite build --outDir dist-test --logLevel error
(setsid node tests/mock.mjs >/tmp/mock.log 2>&1 &); (setsid npx vite preview --bypass-lock --outDir dist-test --port 4180 --host 127.0.0.1 >/tmp/pv.log 2>&1 &); sleep 2; curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4180/
