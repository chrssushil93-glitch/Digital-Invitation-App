-- Nimantran, Phase 3: structured event details, several functions per invitation, version history,
-- and room for the card's own design layer. Additive and safe to run more than once; the same
-- statements are part of supabase/setup.sql. Works with the site before and after this release:
-- new columns have defaults, the guest function only gains keys, and the admin edit keeps its arguments.

-- ================================================================ invitations: details and a larger design layer

-- Structured details (lib/details.ts checks them before saving): the main date and time as a date and a
-- clock time (the card's own wording stays in date_text / time_text), hosts, address, map link, dress
-- code, the date replies are due, and whom guests can call.
alter table public.invites add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.invites drop constraint if exists invites_details_check;
alter table public.invites add constraint invites_details_check check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 8192);
-- The host's design layer now holds text, ornaments, stickers, icons, shapes and photos (lib/layout.ts).
alter table public.invites drop constraint if exists invites_layout_check;
alter table public.invites add constraint invites_layout_check check (jsonb_typeof(layout) = 'object' and pg_column_size(layout) <= 65536);

grant insert (owner, slug, n1, n2, occ, lang, date_text, time_text, venue, msg, design, font, layout, details) on public.invites to authenticated;
grant update (n1, n2, occ, lang, date_text, time_text, venue, msg, design, font, layout, details) on public.invites to authenticated;

-- ================================================================ functions of an event (Mehendi, Haldi, Sangeet, Wedding…)

create table if not exists public.invite_events (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  pos smallint not null default 0 check (pos between 0 and 50),
  kind text not null default '' check (char_length(kind) <= 20),
  name text not null check (char_length(name) between 1 and 60),
  date date,
  start_time time,
  end_time time,
  venue text not null default '' check (char_length(venue) <= 160),
  address text not null default '' check (char_length(address) <= 300),
  map text not null default '' check (char_length(map) <= 300 and (map = '' or map ~ '^https://')),
  dress text not null default '' check (char_length(dress) <= 120),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists invite_events_invite_idx on public.invite_events (invite_id, pos);

-- ================================================================ version history

create table if not exists public.invite_versions (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  owner uuid not null references auth.users(id) on delete cascade,
  label text not null default '' check (char_length(label) <= 40),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 131072),
  created_at timestamptz not null default now()
);
create index if not exists invite_versions_invite_idx on public.invite_versions (invite_id, created_at desc);

-- Hosts read the functions and versions of their own invitations; they change them only through the
-- functions below, which check ownership and the hold on the account.
alter table public.invite_events enable row level security;
alter table public.invite_versions enable row level security;
drop policy if exists "owner reads events" on public.invite_events;
drop policy if exists "owner reads versions" on public.invite_versions;
create policy "owner reads events" on public.invite_events for select to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = auth.uid()));
create policy "owner reads versions" on public.invite_versions for select to authenticated using (owner = auth.uid());

revoke all on public.invite_events, public.invite_versions from anon;
revoke insert, update, delete, truncate, references, trigger on public.invite_events, public.invite_versions from authenticated;
grant select on public.invite_events, public.invite_versions to authenticated;
grant all on public.invite_events, public.invite_versions to service_role;

-- ================================================================ functions

-- An invitation's functions as guests and the history see them, in order.
create or replace function public.invite_events_json(p_invite uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'name', e.name, 'date', e.date,
      'start', coalesce(to_char(e.start_time, 'HH24:MI'), ''), 'end', coalesce(to_char(e.end_time, 'HH24:MI'), ''),
      'venue', e.venue, 'address', e.address, 'map', e.map, 'dress', e.dress, 'note', e.note
    ) order by e.pos, e.created_at), '[]'::jsonb)
  from public.invite_events e where e.invite_id = p_invite;
$$;

-- What a guest sees, now with the details and the functions. Still only invitations that are live.
create or replace function public.get_public_invite(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select (to_jsonb(t) - 'id') || jsonb_build_object('events', public.invite_events_json(t.id))
  from (
    select id, slug, n1, n2, occ, lang, date_text, time_text, venue, msg, design, font, layout, details
    from public.invites
    where slug = p_slug and p_slug ~ '^[a-z0-9]{4,32}$' and status = 'published'
  ) t;
$$;

-- Replaces an invitation's functions with the list the editor sends (up to 12), in that order. Functions
-- that stay keep their ids, so whatever is attached to one later (replies per function) stays with it.
create or replace function public.save_invite_events(p_invite uuid, p_events jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  e jsonb;
  i int := 0;
  v_keep uuid[] := '{}';
  v_id uuid;
  v_name text;
  v_map text;
begin
  if auth.uid() is null then raise exception 'Please sign in again.' using errcode = '42501'; end if;
  if public.is_blocked() then raise exception 'Your account is on hold.' using errcode = '42501'; end if;
  perform 1 from public.invites where id = p_invite and owner = auth.uid() for update;
  if not found then raise exception 'That invitation no longer exists.' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_events) is distinct from 'array' then raise exception 'Functions must be a list.' using errcode = '22023'; end if;
  if jsonb_array_length(p_events) > 12 then raise exception 'An invitation can list up to 12 functions.' using errcode = '22023'; end if;

  for e in select value from jsonb_array_elements(p_events) loop
    v_name := left(btrim(coalesce(e ->> 'name', '')), 60);
    continue when v_name = '';
    v_map := btrim(coalesce(e ->> 'map', ''));
    if v_map !~ '^https://\S+$' or char_length(v_map) > 300 then v_map := ''; end if;
    v_id := null;
    if coalesce(e ->> 'id', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into v_id from public.invite_events where id = (e ->> 'id')::uuid and invite_id = p_invite;
    end if;
    if v_id is null then
      insert into public.invite_events (invite_id, pos, kind, name) values (p_invite, i, '', v_name) returning id into v_id;
    end if;
    update public.invite_events set
      pos = i,
      kind = left(btrim(coalesce(e ->> 'kind', '')), 20),
      name = v_name,
      date = case when coalesce(e ->> 'date', '') ~ '^\d{4}-\d{2}-\d{2}$' then (e ->> 'date')::date end,
      start_time = case when coalesce(e ->> 'start', '') ~ '^([01]\d|2[0-3]):[0-5]\d$' then (e ->> 'start')::time end,
      end_time = case when coalesce(e ->> 'end', '') ~ '^([01]\d|2[0-3]):[0-5]\d$' then (e ->> 'end')::time end,
      venue = left(btrim(coalesce(e ->> 'venue', '')), 160),
      address = left(btrim(coalesce(e ->> 'address', '')), 300),
      map = v_map,
      dress = left(btrim(coalesce(e ->> 'dress', '')), 120),
      note = left(btrim(coalesce(e ->> 'note', '')), 300),
      updated_at = now()
    where id = v_id;
    v_keep := v_keep || v_id;
    i := i + 1;
  end loop;

  delete from public.invite_events where invite_id = p_invite and not (id = any (v_keep));
  return public.invite_events_json(p_invite);
end;
$$;

-- Keeps a copy of an invitation as it is now (text, template, design layer, details and functions) in its
-- history, at most 30 per invitation. With p_min_gap (seconds) it skips when the newest copy is younger,
-- so autosaving every few seconds keeps one copy per stretch of editing; an unchanged invitation adds none.
create or replace function public.invite_snapshot(p_id uuid, p_label text default '', p_min_gap int default 0)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v public.invites%rowtype;
  v_data jsonb;
  v_last public.invite_versions%rowtype;
  v_new uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in again.' using errcode = '42501'; end if;
  if public.is_blocked() then raise exception 'Your account is on hold.' using errcode = '42501'; end if;
  select * into v from public.invites where id = p_id and owner = auth.uid();
  if not found then return null; end if;
  v_data := jsonb_build_object(
    'n1', v.n1, 'n2', v.n2, 'occ', v.occ, 'lang', v.lang, 'date_text', v.date_text, 'time_text', v.time_text,
    'venue', v.venue, 'msg', v.msg, 'design', v.design, 'font', v.font, 'layout', v.layout, 'details', v.details,
    'events', public.invite_events_json(p_id));
  select * into v_last from public.invite_versions where invite_id = p_id order by created_at desc limit 1;
  if found then
    if v_last.data = v_data then return v_last.id; end if;
    if coalesce(p_min_gap, 0) > 0 and v_last.created_at > now() - make_interval(secs => p_min_gap) then return null; end if;
  end if;
  insert into public.invite_versions (invite_id, owner, label, data)
  values (p_id, v.owner, left(btrim(coalesce(p_label, '')), 40), v_data)
  returning id into v_new;
  delete from public.invite_versions where invite_id = p_id and id not in (
    select id from public.invite_versions where invite_id = p_id order by created_at desc limit 30);
  return v_new;
end;
$$;

-- The history list for the editor: when, why, and enough to tell the versions apart.
create or replace function public.invite_history(p_invite uuid)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', v.id, 'label', v.label, 'at', v.created_at,
      'n1', coalesce(v.data ->> 'n1', ''), 'n2', coalesce(v.data ->> 'n2', ''), 'design', coalesce(v.data ->> 'design', ''),
      'events', case when jsonb_typeof(v.data -> 'events') = 'array' then jsonb_array_length(v.data -> 'events') else 0 end
    ) order by v.created_at desc), '[]'::jsonb)
  from (
    select * from public.invite_versions
    where invite_id = p_invite and owner = auth.uid()
    order by created_at desc limit 30
  ) v;
$$;

-- The design layers kept in the host's history: a photo that a version still shows is not deleted (lib/media.ts).
create or replace function public.version_layouts()
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(v.data -> 'layout'), '[]'::jsonb)
  from public.invite_versions v
  where v.owner = auth.uid() and jsonb_typeof(v.data -> 'layout') = 'object';
$$;

-- Admin edit: "clear_photos" now also takes the host's photos out of the design layer's elements, and out of
-- the copies in the invitation's history, so a restore cannot bring back a photo the site team took off.
create or replace function public.admin_update_invite(p_id uuid, p_fields jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v public.invites%rowtype;
begin
  perform public.admin_guard();
  select * into v from public.invites where id = p_id for update;
  if not found then raise exception 'That invitation no longer exists.' using errcode = 'P0002'; end if;
  update public.invites set
    n1 = coalesce(nullif(btrim(p_fields ->> 'n1'), ''), n1),
    n2 = coalesce(p_fields ->> 'n2', n2),
    occ = coalesce(p_fields ->> 'occ', occ),
    lang = coalesce(p_fields ->> 'lang', lang),
    date_text = coalesce(p_fields ->> 'date_text', date_text),
    time_text = coalesce(p_fields ->> 'time_text', time_text),
    venue = coalesce(p_fields ->> 'venue', venue),
    msg = coalesce(p_fields ->> 'msg', msg),
    design = coalesce(p_fields ->> 'design', design),
    font = left(coalesce(p_fields ->> 'font', font), 40),
    layout = case when coalesce(p_fields ->> 'clear_photos', '') = 'true'
      then (layout - 'photos' - 'bg') || jsonb_build_object('items', coalesce((
        select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(layout -> 'items') = 'array' then layout -> 'items' else '[]'::jsonb end) x
        where x ->> 't' is distinct from 'photo'), '[]'::jsonb))
      else layout end
  where id = p_id;
  if coalesce(p_fields ->> 'clear_photos', '') = 'true' then
    update public.invite_versions set data = jsonb_set(data, '{layout}',
      ((data -> 'layout') - 'photos' - 'bg') || jsonb_build_object('items', coalesce((
        select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(data -> 'layout' -> 'items') = 'array' then data -> 'layout' -> 'items' else '[]'::jsonb end) x
        where x ->> 't' is distinct from 'photo'), '[]'::jsonb)))
    where invite_id = p_id and jsonb_typeof(data -> 'layout') = 'object';
  end if;
  perform public.admin_note('invite.edit', concat_ws(' & ', v.n1, nullif(v.n2, '')) || ' (' || v.slug || ')',
    jsonb_build_object('invite_id', p_id));
end;
$$;

-- The card of an invitation and the cards of the copies in its history, so the site can remove their
-- photos' files when an admin takes the photos off or deletes the invitation.
create or replace function public.admin_invite_layouts(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return coalesce((
    select jsonb_agg(s.l) from (
      select i.layout as l from public.invites i where i.id = p_id
      union all
      select v.data -> 'layout' from public.invite_versions v
      where v.invite_id = p_id and jsonb_typeof(v.data -> 'layout') = 'object'
    ) s), '[]'::jsonb);
end;
$$;

revoke all on function public.invite_events_json(uuid) from public, anon, authenticated;
revoke all on function public.get_public_invite(text) from public, anon, authenticated;
revoke all on function public.save_invite_events(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.invite_snapshot(uuid, text, int) from public, anon, authenticated;
grant execute on function public.get_public_invite(text) to anon, authenticated;
grant execute on function public.save_invite_events(uuid, jsonb) to authenticated;
grant execute on function public.invite_snapshot(uuid, text, int) to authenticated;
revoke all on function public.admin_update_invite(uuid, jsonb) from public, anon;
grant execute on function public.admin_update_invite(uuid, jsonb) to authenticated;
revoke all on function public.admin_invite_layouts(uuid) from public, anon;
grant execute on function public.admin_invite_layouts(uuid) to authenticated;

revoke all on function public.invite_history(uuid) from public, anon, authenticated;
revoke all on function public.version_layouts() from public, anon, authenticated;
grant execute on function public.invite_history(uuid) to authenticated;
grant execute on function public.version_layouts() to authenticated;

notify pgrst, 'reload schema';
