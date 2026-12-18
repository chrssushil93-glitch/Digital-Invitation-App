-- Nimantran, The Midnight Club: the host's settings for the New Year experience, a guest's reply with a
-- mobile number and an entry pass, and a flood guard for what guests send. Additive and safe to run more
-- than once; the same statements are part of supabase/setup.sql. Works with the site before and after
-- this release: new columns have defaults, the guest function only gains a key, the old reply function
-- is untouched.

-- ================================================================ invitations: the experience's settings

-- The Midnight Club's settings (lib/club.ts checks them before saving): every word a guest reads, the
-- colours, the stalls and their prizes. Empty for every other design.
alter table public.invites add column if not exists experience jsonb not null default '{}'::jsonb;
alter table public.invites drop constraint if exists invites_experience_check;
alter table public.invites add constraint invites_experience_check check (jsonb_typeof(experience) = 'object' and pg_column_size(experience) <= 65536);

grant insert (experience) on public.invites to authenticated;
grant update (experience) on public.invites to authenticated;

-- The guest function gains the settings.
create or replace function public.get_public_invite(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select (to_jsonb(t) - 'id') || jsonb_build_object('events', public.invite_events_json(t.id))
  from (
    select id, slug, n1, n2, occ, lang, date_text, time_text, venue, msg, design, font, layout, details, experience
    from public.invites
    where slug = p_slug and p_slug ~ '^[a-z0-9]{4,32}$' and status = 'published'
  ) t;
$$;

-- ================================================================ replies: mobile, email and the entry pass

-- A Midnight Club reply carries the guest's mobile number (it tells one guest from another), an email if
-- they gave one, the code on their entry pass, and a hash of the random key their browser keeps (so the
-- same browser can change its own answer). Replies to every other design leave them empty.
alter table public.rsvps add column if not exists phone text not null default '';
alter table public.rsvps add column if not exists email text not null default '';
alter table public.rsvps add column if not exists pass text;
alter table public.rsvps add column if not exists visitor text;
alter table public.rsvps drop constraint if exists rsvps_phone_check;
alter table public.rsvps add constraint rsvps_phone_check check (phone ~ '^[0-9]{0,15}$');
alter table public.rsvps drop constraint if exists rsvps_email_check;
alter table public.rsvps add constraint rsvps_email_check check (char_length(email) <= 254);
alter table public.rsvps drop constraint if exists rsvps_pass_check;
alter table public.rsvps add constraint rsvps_pass_check check (pass is null or pass ~ '^[A-HJKMNP-Z2-9]{10}$');
alter table public.rsvps drop constraint if exists rsvps_visitor_check;
alter table public.rsvps add constraint rsvps_visitor_check check (visitor is null or visitor ~ '^[0-9a-f]{64}$');
create unique index if not exists rsvps_pass_idx on public.rsvps (pass) where pass is not null;
create index if not exists rsvps_visitor_idx on public.rsvps (invite_id, visitor) where visitor is not null;

-- ================================================================ flood guard for guests

-- One row per thing a guest sends (a reply now; pins and photos for the wall later), kept two hours.
create table if not exists public.club_hits (
  id bigint generated always as identity primary key,
  invite_id uuid not null references public.invites(id) on delete cascade,
  visitor text not null check (visitor ~ '^[0-9a-f]{64}$'),
  kind text not null check (char_length(kind) between 1 and 20),
  created_at timestamptz not null default now()
);
create index if not exists club_hits_visitor_idx on public.club_hits (invite_id, visitor, kind, created_at);
create index if not exists club_hits_kind_idx on public.club_hits (invite_id, kind, created_at);
alter table public.club_hits enable row level security;
-- No policies: only the functions below reach it.
revoke all on public.club_hits from anon, authenticated;
grant all on public.club_hits to service_role;

-- ================================================================ guest functions

-- A guest's reply to The Midnight Club. Yes needs the guest's mobile number: it is how one guest is told
-- from another, so replying again (from another browser or phone) updates the same reply and keeps the
-- same pass. No needs only the name. p_secret is the random key the guest's browser keeps; only its hash
-- is stored. Returns {"ok":true,"pass":"…"} for yes, {"ok":true} for no, or
-- {"ok":false,"error":"invalid" | "busy" | "closed"}.
create or replace function public.submit_club_rsvp(
  p_slug text, p_secret text, p_name text, p_resp text, p_phone text, p_email text, p_guests int
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_design text;
  v_exp jsonb;
  v_raw text;
  v_max int := 10;
  v_visitor text;
  v_name text := btrim(left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:][:space:]]+', ' ', 'g')), 80));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_guests int := coalesce(p_guests, 1);
  v_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_pass text;
  v_i int;
  v_row uuid;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  select id, design, experience into v_id, v_design, v_exp
  from public.invites where slug = p_slug and status = 'published';
  if v_id is null or v_design is distinct from 'The Midnight Club' then return '{"ok":false,"error":"closed"}'::jsonb; end if;

  -- The reply form's checks, made again.
  if p_secret is null or p_secret !~ '^[0-9a-f]{32}$' or v_name = '' or p_resp is null or p_resp not in ('yes', 'no') then
    return '{"ok":false,"error":"invalid"}'::jsonb;
  end if;
  if p_resp = 'yes' then
    -- One number however it was typed: 098765 43210, +91 98765 43210 and 9876543210 are the same guest.
    if char_length(v_phone) = 11 and left(v_phone, 1) = '0' then v_phone := substr(v_phone, 2);
    elsif char_length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := substr(v_phone, 3);
    end if;
    -- The host's limit on people per reply (lib/club.ts keeps it between 1 and 20).
    v_raw := btrim(coalesce(v_exp #>> '{rsvp,maxGuests}', ''));
    if v_raw ~ '^[0-9]{1,3}(\.[0-9]+)?$' then v_max := greatest(1, least(20, round(v_raw::numeric)::int)); end if;
    if char_length(v_phone) not between 10 and 15
       or (v_email <> '' and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
       or v_guests < 1 or v_guests > v_max then
      return '{"ok":false,"error":"invalid"}'::jsonb;
    end if;
  end if;

  v_visitor := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');

  -- Flood guard: six replies an hour from one browser, three hundred an hour for one invitation.
  delete from public.club_hits where invite_id = v_id and created_at < now() - interval '2 hours';
  if (select count(*) from public.club_hits
      where invite_id = v_id and visitor = v_visitor and kind = 'rsvp' and created_at > now() - interval '1 hour') >= 6
     or (select count(*) from public.club_hits
      where invite_id = v_id and kind = 'rsvp' and created_at > now() - interval '1 hour') >= 300 then
    return '{"ok":false,"error":"busy"}'::jsonb;
  end if;
  insert into public.club_hits (invite_id, visitor, kind) values (v_id, v_visitor, 'rsvp');

  if p_resp = 'yes' then
    -- This browser said no before: the yes takes its place.
    delete from public.rsvps where invite_id = v_id and name_key = 'V:' || v_visitor;
    -- A fresh pass code: ten letters and digits that cannot be misread (no 0/O, 1/I/L), from random bytes.
    loop
      v_bytes := uuid_send(gen_random_uuid());
      v_pass := '';
      foreach v_i in array array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11] loop
        v_pass := v_pass || substr(v_alpha, get_byte(v_bytes, v_i) % 31 + 1, 1);
      end loop;
      exit when not exists (select 1 from public.rsvps where pass = v_pass);
    end loop;
    -- name_key starts with a capital so the older reply function (which lower-cases names) never reaches it.
    insert into public.rsvps (invite_id, name, name_key, resp, guests, note, phone, email, pass, visitor, updated_at)
    values (v_id, v_name, 'P:' || v_phone, 'yes', v_guests, '', v_phone, v_email, v_pass, v_visitor, now())
    on conflict (invite_id, name_key) do update
      set name = excluded.name,
          resp = 'yes',
          guests = excluded.guests,
          email = case when excluded.email <> '' then excluded.email else public.rsvps.email end,
          visitor = excluded.visitor,
          pass = coalesce(public.rsvps.pass, excluded.pass),
          updated_at = now()
    returning pass into v_pass;
    return jsonb_build_object('ok', true, 'pass', v_pass);
  end if;

  -- No: this browser's latest yes becomes a no (its pass stays with it, should they change their mind again).
  select id into v_row from public.rsvps
  where invite_id = v_id and visitor = v_visitor and name_key like 'P:%'
  order by updated_at desc limit 1;
  if v_row is not null then
    update public.rsvps set name = v_name, resp = 'no', updated_at = now() where id = v_row;
  else
    insert into public.rsvps (invite_id, name, name_key, resp, guests, note, visitor, updated_at)
    values (v_id, v_name, 'V:' || v_visitor, 'no', 1, '', v_visitor, now())
    on conflict (invite_id, name_key) do update set name = excluded.name, resp = 'no', guests = 1, updated_at = now();
  end if;
  return '{"ok":true}'::jsonb;
end;
$$;

-- What an entry pass shows: the guest's name and party size with the invitation's public details. Never
-- the guest's phone or email. Null for an unknown code or an invitation that is not live.
create or replace function public.get_club_pass(p_slug text, p_pass text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'name', r.name, 'guests', r.guests, 'resp', r.resp, 'pass', r.pass,
    'slug', i.slug, 'n1', i.n1, 'venue', i.venue, 'date_text', i.date_text, 'time_text', i.time_text,
    'design', i.design, 'details', i.details, 'experience', i.experience)
  from public.rsvps r join public.invites i on i.id = r.invite_id
  where p_slug ~ '^[a-z0-9]{4,32}$' and p_pass ~ '^[A-HJKMNP-Z2-9]{10}$'
    and i.slug = p_slug and r.pass = p_pass and i.status = 'published';
$$;

-- ================================================================ what each guest has won
-- One row per browser per invitation: the stalls' results (lib/clubgames.ts cleanResults gives their
-- shape), so a guest's haul is kept with the invitation and not only on their phone. Only the function
-- below writes it; nobody reads it directly.
create table if not exists public.club_visits (
  invite_id uuid not null references public.invites (id) on delete cascade,
  visitor text not null check (visitor ~ '^[0-9a-f]{64}$'),
  name text not null default '' check (char_length(name) <= 80),
  results jsonb not null default '{}'::jsonb
    check (jsonb_typeof(results) = 'object' and pg_column_size(results) <= 8192),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (invite_id, visitor)
);
alter table public.club_visits enable row level security;
revoke all on public.club_visits from anon, authenticated;
grant all on public.club_visits to service_role;

-- A guest's results after a stall: true when kept, false when refused (not a live club invitation, not
-- results, or too many saves).
create or replace function public.club_save(p_slug text, p_secret text, p_name text, p_results jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_visitor text;
  v_name text := btrim(left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:][:space:]]+', ' ', 'g')), 80));
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return false; end if;
  select id into v_id from public.invites
  where slug = p_slug and status = 'published' and design = 'The Midnight Club';
  if v_id is null then return false; end if;
  if p_secret is null or p_secret !~ '^[0-9a-f]{32}$' then return false; end if;
  -- The stalls' results: an object holding only what the stalls produce, and small.
  if p_results is null or jsonb_typeof(p_results) <> 'object' or pg_column_size(p_results) > 8192
     or (p_results - array['oracle', 'balloons', 'rings', 'mood', 'wish']) <> '{}'::jsonb then
    return false;
  end if;
  v_visitor := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');

  -- Flood guard: 120 saves an hour from one browser, 3000 an hour for one invitation, 5000 browsers in all.
  delete from public.club_hits where invite_id = v_id and created_at < now() - interval '2 hours';
  if (select count(*) from public.club_hits
      where invite_id = v_id and visitor = v_visitor and kind = 'save' and created_at > now() - interval '1 hour') >= 120
     or (select count(*) from public.club_hits
      where invite_id = v_id and kind = 'save' and created_at > now() - interval '1 hour') >= 3000
     or (not exists (select 1 from public.club_visits where invite_id = v_id and visitor = v_visitor)
         and (select count(*) from public.club_visits where invite_id = v_id) >= 5000) then
    return false;
  end if;
  insert into public.club_hits (invite_id, visitor, kind) values (v_id, v_visitor, 'save');

  insert into public.club_visits (invite_id, visitor, name, results)
  values (v_id, v_visitor, v_name, p_results)
  on conflict (invite_id, visitor) do update
    set name = excluded.name, results = excluded.results, updated_at = now();
  return true;
end;
$$;

-- Who may call these.
revoke all on function public.submit_club_rsvp(text, text, text, text, text, text, int) from public, anon, authenticated;
revoke all on function public.get_club_pass(text, text) from public, anon, authenticated;
grant execute on function public.submit_club_rsvp(text, text, text, text, text, text, int) to anon, authenticated;
grant execute on function public.get_club_pass(text, text) to anon, authenticated;
revoke all on function public.club_save(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.club_save(text, text, text, jsonb) to anon, authenticated;

-- Make the API notice the changes straight away.
notify pgrst, 'reload schema';
