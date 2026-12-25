#!/usr/bin/env bash
# bash tests/db_check.sh: on the local database (tests/stack), an invitation can be saved in each of the
# thirteen languages (lib/langs.ts) and not in an unknown one. Nothing is kept: the trial is rolled back.
set -euo pipefail
P="psql -h ${PGHOST:-127.0.0.1} -U ${PGUSER:-postgres} -d ${PGDATABASE:-nm} -v ON_ERROR_STOP=1 -qAt"
got=$($P <<'SQL'
begin;
create temp table tried (n int, code text, saved boolean);
do $$
declare
  codes text[] := array['en','hi','mr','gu','ta','kn','te','ml','bn','pa','es','es-MX','de','xx','EN','es-mx',''];
  target public.invites.id%type;
begin
  select id into target from public.invites order by created_at limit 1;
  if target is null then raise exception 'no invitation to try the languages on'; end if;
  for i in 1 .. array_length(codes, 1) loop
    begin
      update public.invites set lang = codes[i] where id = target;
      insert into tried values (i, codes[i], true);
    exception when check_violation then
      insert into tried values (i, codes[i], false);
    end;
  end loop;
end $$;
select string_agg(code || '=' || case when saved then 'saved' else 'refused' end, ' ' order by n) from tried;
rollback;
SQL
)
want="en=saved hi=saved mr=saved gu=saved ta=saved kn=saved te=saved ml=saved bn=saved pa=saved es=saved es-MX=saved de=saved xx=refused EN=refused es-mx=refused =refused"
if [ "$got" = "$want" ]; then
  echo "DB CHECK OK: 13 languages saved; xx, EN, es-mx and empty refused"
else
  echo "DB CHECK FAILED"
  echo "  got:  $got"
  echo "  want: $want"
  exit 1
fi
