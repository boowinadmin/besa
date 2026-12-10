#!/usr/bin/env bash
# Applies every migration to a throwaway database and runs the SQL integrity tests.
# Usage: PGHOST=... PGPORT=... PGUSER=... scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="besa_test_$$"
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run supabase/tests/00_supabase_shim.sql
for f in supabase/migrations/*.sql; do echo "migrate: $f"; run "$f"; done
echo "seed: supabase/seed.sql"; run supabase/seed.sql
for f in supabase/tests/[1-9]*.sql; do [ -e "$f" ] || continue; echo "test: $f"; run "$f"; done
echo "All database tests passed."
