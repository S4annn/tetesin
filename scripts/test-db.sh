#!/usr/bin/env bash
# Uji migrasi + aturan bisnis di database Postgres lokal yang dibuat ulang setiap kali.
# Butuh: psql dan server Postgres 15+ yang bisa dihubungi lewat PG* env (default: localhost, user postgres).
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${TEST_DB:-tetesin_test}"
if [[ ! "$DB" =~ ^tetesin_test(_[a-z0-9_]+)?$ ]]; then echo "Refusing non-test database name" >&2; exit 1; fi
case "${PGHOST:-localhost}" in localhost|127.0.0.1|::1) ;; *) echo "Refusing non-local database host" >&2; exit 1;; esac
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/supabase_stub.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/rules_test.sql
