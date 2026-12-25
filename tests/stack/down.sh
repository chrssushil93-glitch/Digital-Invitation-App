#!/bin/bash
# Stops what up.sh started (the database keeps its data).
D=$(cd "$(dirname "$0")" && pwd)
for n in proxy rest auth; do [ -f "$D/.$n.pid" ] && kill "$(cat "$D/.$n.pid")" 2>/dev/null; rm -f "$D/.$n.pid"; done
su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /var/lib/postgresql/nm stop" >/dev/null 2>&1 || true
