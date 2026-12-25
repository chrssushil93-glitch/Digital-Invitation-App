#!/bin/bash
# Local stand-in for the Supabase project, for checks on a Linux machine with Postgres 16 (run as root):
# Postgres on 5432, PostgREST (data) and GoTrue (sign-in) behind one address, http://127.0.0.1:54321,
# like a Supabase project URL. Keys are made up on first run (keys.env, git-ignored); .env.local is
# written only if there is none. Idempotent. Stop with tests/stack/down.sh.
set -e
D=$(cd "$(dirname "$0")" && pwd); R=$(cd "$D/../.." && pwd); B="$D/.bin"; PGD=/var/lib/postgresql/nm; PGBIN=/usr/lib/postgresql/16/bin
mkdir -p "$B"
[ -x "$B/postgrest" ] || { curl -fsSL https://github.com/PostgREST/postgrest/releases/download/v12.2.3/postgrest-v12.2.3-linux-static-x64.tar.xz | tar xJ -C "$B"; }
[ -x "$B/auth" ] || { curl -fsSL https://github.com/supabase/auth/releases/download/v2.170.0/auth-v2.170.0-x86.tar.gz | tar xz -C "$B"; }
node "$D/keys.cjs"; set -a; . "$D/keys.env"; set +a
if [ ! -f "$R/.env.local" ]; then (umask 077; printf 'NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nNEXT_PUBLIC_SUPABASE_ANON_KEY=%s\nNEXT_PUBLIC_SITE_URL=http://localhost:3100\nPAYMENTS_DB_SECRET=%s\nSETTINGS_ENCRYPTION_KEY=%s\n' "$ANON_KEY" "$PAYMENTS_DB_SECRET" "$SETTINGS_ENCRYPTION_KEY" > "$R/.env.local"); fi
if [ ! -d "$PGD" ]; then su postgres -c "$PGBIN/initdb -D $PGD -A trust -U postgres -E UTF8 --locale=C.UTF-8" >/dev/null; fi
if ! $PGBIN/pg_isready -h 127.0.0.1 -p 5432 -q; then su postgres -c "$PGBIN/pg_ctl -D $PGD -l $PGD/server.log -o '-p 5432 -k /tmp -c listen_addresses=127.0.0.1' start" >/dev/null; sleep 2; fi
P="psql -h 127.0.0.1 -U postgres -v ON_ERROR_STOP=1 -q"
fresh=0
if ! $P -d postgres -tAc "select 1 from pg_database where datname='nm'" | grep -q 1; then $P -d postgres -c "create database nm"; $P -d nm -f "$D/bootstrap.sql"; fresh=1; fi
start() { local name=$1; shift; if [ -f "$D/.$name.pid" ] && kill -0 "$(cat "$D/.$name.pid")" 2>/dev/null; then return; fi
  nohup "$@" >"$D/.$name.log" 2>&1 & echo $! >"$D/.$name.pid"; }
export GOTRUE_API_HOST=127.0.0.1 PORT=9999 API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1 GOTRUE_DB_DRIVER=postgres \
  DATABASE_URL="postgres://supabase_auth_admin:pg@127.0.0.1:5432/nm?sslmode=disable" GOTRUE_DB_MIGRATIONS_PATH="$B/migrations" \
  GOTRUE_SITE_URL=http://localhost:3100 GOTRUE_URI_ALLOW_LIST="http://localhost:3100/**" GOTRUE_JWT_SECRET="$JWT_SECRET" \
  GOTRUE_JWT_EXP=3600 GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_ADMIN_ROLES=service_role \
  GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_SMTP_ADMIN_EMAIL=admin@example.com GOTRUE_LOG_LEVEL=warn
start auth "$B/auth"
export PGRST_DB_URI="postgres://authenticator:pg@127.0.0.1:5432/nm" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon \
  PGRST_JWT_SECRET="$JWT_SECRET" PGRST_SERVER_PORT=3001 PGRST_SERVER_HOST=127.0.0.1 PGRST_LOG_LEVEL=warn
start rest "$B/postgrest"
start proxy node "$D/proxy.cjs"
for i in $(seq 1 30); do (exec 3<>/dev/tcp/127.0.0.1/9999) 2>/dev/null && break; sleep 1; done
if [ $fresh = 1 ]; then
  for i in $(seq 1 30); do $P -d nm -tAc "select to_regclass('auth.users')" | grep -q users && break; sleep 1; done
  $P -d nm -f "$R/supabase/setup.sql" >/dev/null && $P -d nm -c "notify pgrst, 'reload schema'"
  bash "$D/seed.sh"
fi
echo "local stack up: http://127.0.0.1:54321"
