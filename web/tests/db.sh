#!/bin/bash
# يشغّل اختبارات القاعدة على Postgres محلي: PGHOST=/tmp PGPORT=5599
set -e; cd "$(dirname "$0")"; export PGUSER=postgres PGHOST=${PGHOST:-/tmp} PGPORT=${PGPORT:-5599}
dropdb --if-exists mhtest; createdb mhtest; for r in anon authenticated service_role; do psql -qc "drop role if exists $r" postgres; done 2>/dev/null || true
psql -qd mhtest -v ON_ERROR_STOP=0 -f stub.sql 2>/dev/null; psql -qd mhtest -v ON_ERROR_STOP=1 -f ../supabase/0001_mihwer.sql -f ../supabase/0003_together_sarh.sql -f ../supabase/0004_frozen.sql -f ../supabase/0005_board.sql; psql -d mhtest -f db.sql 2>&1 | grep -E "ok |FAIL|ERROR"
