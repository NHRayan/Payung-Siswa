#!/usr/bin/env bash
# Author: Nahid Hasan Rayan (NHR)
# Runs every migration and every pgTAP test on a throwaway Postgres. Usage: pnpm db:test
# Set PGURL to use an existing superuser connection to an empty scratch database instead.
set -euo pipefail
cd "$(dirname "$0")/../.."
DIR="$(pwd)"
PORT=54329
SOCK=/tmp/payung-pg
DATA=/tmp/payung-pgdata

if [ -z "${PGURL:-}" ]; then
  BIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
  RUN=""
  if [ "$(id -u)" = "0" ]; then RUN="su postgres -c"; fi
  exec_pg() { if [ -n "$RUN" ]; then $RUN "$*"; else bash -c "$*"; fi; }
  rm -rf "$DATA" "$SOCK"; mkdir -p "$SOCK"
  if [ -n "$RUN" ]; then chown postgres "$SOCK"; mkdir -p "$DATA"; chown postgres "$DATA"; fi
  exec_pg "$BIN/initdb -D $DATA -U postgres --auth=trust >/dev/null"
  exec_pg "$BIN/pg_ctl -D $DATA -o '-p $PORT -k $SOCK -c listen_addresses=' -w -l /tmp/payung-pg.log start >/dev/null"
  trap 'exec_pg "$BIN/pg_ctl -D $DATA -m immediate stop >/dev/null" || true' EXIT
  LOCAL_PG=1
  PGURL="postgresql://postgres@localhost:$PORT/payung_test?host=$SOCK"
  psql "postgresql://postgres@localhost:$PORT/postgres?host=$SOCK" -qc "create database payung_test"
fi

psql "$PGURL" -v ON_ERROR_STOP=1 -q -f supabase/test-support/local_stub.sql
for f in supabase/migrations/*.sql; do
  echo "migrate $f"
  psql "$PGURL" -v ON_ERROR_STOP=1 -q -f "$f"
done
if [ -n "${LOCAL_PG:-}" ]; then
  PGHOST="$SOCK" PGPORT="$PORT" PGUSER=postgres pg_prove -d payung_test supabase/tests/*.sql
else
  PGDATABASE="$PGURL" pg_prove supabase/tests/*.sql
fi
PGURL="$PGURL" bash supabase/tests/concurrency.sh
