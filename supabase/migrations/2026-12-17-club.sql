-- Nimantran, The Midnight Club: the host's settings for the New Year experience, a guest's reply with a
-- mobile number and an entry pass, what each guest wins at the stalls, the Midnight Wall with its photo
-- bucket, and a flood guard for what guests send. Additive and safe to run more than once; the same
-- statements are part of supabase/setup.sql. Works with the site before and after this release: new
-- columns have defaults, the guest function only gains a key, the old reply function is untouched.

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
    -- A Midnight Club invitation keeps the host's own project name in n2 (the studio's name for it): not for guests.
    select id, slug, n1, case when design = 'The Midnight Club' then '' else n2 end as n2, occ, lang, date_text, time_text, venue, msg,
           design, font, layout, details, experience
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

-- One row per thing a guest sends (a reply, a save of results, a pin), kept two hours.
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

-- ================================================================ the Midnight Wall
-- What guests pin for everyone to see: a stall's result or a wish, with their name, perhaps a line of
-- their own and a photo. Guests pin and remove only through the functions below, which check the words,
-- the limits and the host's settings; hosts (and site admins) read and moderate through row level
-- security. A guest owns a pin by holding the random key their browser keeps; only its hash is stored.

create table if not exists public.wall_posts (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites (id) on delete cascade,
  visitor text not null check (visitor ~ '^[0-9a-f]{64}$'),
  name text not null check (char_length(name) between 1 and 32),
  kind text not null check (kind in ('oracle', 'balloons', 'rings', 'mood', 'wish')),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 4096),
  photo text check (photo is null or photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp)$'),
  status text not null default 'live' check (status in ('live', 'pending', 'hidden')),
  created_at timestamptz not null default now()
);
create index if not exists wall_posts_list_idx on public.wall_posts (invite_id, status, created_at desc);
create index if not exists wall_posts_visitor_idx on public.wall_posts (invite_id, visitor, created_at desc);
alter table public.wall_posts enable row level security;
-- Hosts see every column but the poster's device hash, change only the status, and delete.
revoke all on public.wall_posts from anon, authenticated;
grant select (id, invite_id, name, kind, body, photo, status, created_at) on public.wall_posts to authenticated;
grant update (status) on public.wall_posts to authenticated;
grant delete on public.wall_posts to authenticated;
grant all on public.wall_posts to service_role;
drop policy if exists "wall: hosts and admins read posts" on public.wall_posts;
create policy "wall: hosts and admins read posts" on public.wall_posts for select to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = (select auth.uid())) or (select public.is_admin()));
drop policy if exists "wall: hosts and admins moderate posts" on public.wall_posts;
create policy "wall: hosts and admins moderate posts" on public.wall_posts for update to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = (select auth.uid())) or (select public.is_admin()))
  with check (exists (select 1 from public.invites i where i.id = invite_id and i.owner = (select auth.uid())) or (select public.is_admin()));
drop policy if exists "wall: hosts and admins remove posts" on public.wall_posts;
create policy "wall: hosts and admins remove posts" on public.wall_posts for delete to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = (select auth.uid())) or (select public.is_admin()));

-- A place for one guest photo in the wall-photos bucket, handed out by club_upload_ok. Storage takes a
-- file only at a place handed out in the last fifteen minutes, and only once. post_id is set when the
-- photo is pinned; gone_at when its pin is deleted, after which anyone may clear the file away (as they
-- may a photo never pinned within the hour).
create table if not exists public.club_uploads (
  path text primary key check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp)$'),
  -- Emptied when the invitation is deleted: its photos are then free to be cleared away.
  invite_id uuid references public.invites (id) on delete set null,
  visitor text not null check (visitor ~ '^[0-9a-f]{64}$'),
  post_id uuid,
  created_at timestamptz not null default now(),
  gone_at timestamptz
);
create index if not exists club_uploads_visitor_idx on public.club_uploads (invite_id, visitor, created_at);
create index if not exists club_uploads_invite_idx on public.club_uploads (invite_id, created_at);
alter table public.club_uploads enable row level security;
-- No policies: only the functions below reach it.
revoke all on public.club_uploads from anon, authenticated;
grant all on public.club_uploads to service_role;

-- What is wrong with a piece of text for the wall: 'link', 'words', or null when it may go up. The same
-- check as lib/clubwords.ts, with the same two lists (a unit test keeps them equal): compatibility forms
-- unfolded, accents and invisible characters dropped; an address is told by its case, a word after
-- lower-casing and undoing digit swaps, and only on its own, with an optional English ending.
create or replace function public.wall_problem(p text)
returns text language plpgsql immutable set search_path = public as $$
declare
  c_words constant text := 'fuck|motherfucker|fuk|fck|shit|shitty|shithead|bullshit|bitch|bastard|asshole|arsehole|dick|dickhead|cock|pussy|cunt|twat|wanker|slut|whore|nigger|nigga|faggot|fag|retard|chink|paki|porn|xxx|nudes|rape|rapist|dildo|boobs|tits|madarchod|maderchod|behenchod|bhenchod|benchod|behanchod|bahenchod|chutiya|chutiye|chutia|choot|chut|gaand|gandu|gaandu|lund|lauda|lavda|lawda|lodu|bhosdi|bhosdike|bhosdiwale|bhosda|bhosadi|randi|harami|haramkhor|kutiya|jhaat|jhaatu|chodu|bsdk|bkl|mkc|चूतिया|चुतिया|चूत|मादरचोद|बहनचोद|भेनचोद|भोसड़ी|भोसड़ीके|भोसडी|गांड|गाँड|गांडू|गाण्डू|लौड़ा|लौडा|लंड|रंडी|रण्डी|हरामी|हरामखोर|झाट|झांटू|कुतिया|चोदू';
  c_tlds constant text := 'com|net|org|in|io|co|me|ly|xyz|app|info|biz|online|site|link|gg|tv|us|uk|ru|cn|shop|store|live|club|top|ai|dev|ws|cc|tk';
  c_edge constant text := '[^a-z0-9\u0900-\u097f]';
  t text := regexp_replace(normalize(coalesce(p, ''), NFKD), '[\u0300-\u036f\u200b-\u200d\u2060\ufeff\u00ad]', '', 'g');
begin
  if t ~ ('[hH][tT][tT][pP][sS]?://|[wW][wW][wW]\.|[a-zA-Z0-9-]+\.(' || c_tlds || ')($|[^a-zA-Z0-9\u0900-\u097f])') then
    return 'link';
  end if;
  if translate(lower(t), '013457@$', 'oieastas')
     ~ ('(^|' || c_edge || ')(' || normalize(c_words, NFKD) || ')(s|es|ed|er|ers|ing|in|z)?($|' || c_edge || ')') then
    return 'words';
  end if;
  return null;
end;
$$;

-- One line of a pin's text: control characters and runs of spaces become one space, ends trimmed. Null
-- unless it is text of 1 to p_max characters.
create or replace function public.wall_line(p jsonb, p_max int)
returns text language sql immutable set search_path = public as $$
  select case when jsonb_typeof(p) = 'string'
                and char_length(btrim(regexp_replace(p #>> '{}', '[[:cntrl:][:space:]]+', ' ', 'g'))) between 1 and p_max
              then btrim(regexp_replace(p #>> '{}', '[[:cntrl:][:space:]]+', ' ', 'g')) end;
$$;

-- A pin's contents checked, as lib/clubwall.ts cleanBody does: the keys of its kind and nothing else,
-- every text one line within its limit, numbers in range; the guest's own line (note) may be left out
-- or empty. Returns the tidied contents, or null.
create or replace function public.wall_clean(p_kind text, p_body jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  v_out jsonb;
  v_note text;
  v_text text;
  v_key text;
  v_item jsonb;
  v_most int;
  v_list jsonb := '[]'::jsonb;
begin
  if p_body is null or jsonb_typeof(p_body) <> 'object' then return null; end if;
  if p_kind <> 'wish' and p_body ? 'note' then
    if jsonb_typeof(p_body -> 'note') <> 'string' then return null; end if;
    if btrim(regexp_replace(p_body ->> 'note', '[[:cntrl:][:space:]]+', ' ', 'g')) <> '' then
      v_note := public.wall_line(p_body -> 'note', 140);
      if v_note is null then return null; end if;
    end if;
  end if;
  case p_kind
    when 'wish' then
      if (p_body - 'text') <> '{}'::jsonb then return null; end if;
      v_text := public.wall_line(p_body -> 'text', 140);
      if v_text is null then return null; end if;
      return jsonb_build_object('text', v_text);
    when 'oracle' then
      if (p_body - array['cat', 'text', 'note']) <> '{}'::jsonb or jsonb_typeof(p_body -> 'cat') is distinct from 'string'
         or p_body ->> 'cat' not in ('love', 'money', 'career', 'travel', 'adventure', 'friendship', 'happiness') then
        return null;
      end if;
      v_text := public.wall_line(p_body -> 'text', 160);
      if v_text is null then return null; end if;
      v_out := jsonb_build_object('cat', p_body ->> 'cat', 'text', v_text);
    when 'balloons', 'rings' then
      -- At most one prize per balloon (12) or bottle (9).
      v_most := 12 - 3 * (p_kind = 'rings')::int;
      if (p_body - array['prizes', 'note']) <> '{}'::jsonb or jsonb_typeof(p_body -> 'prizes') is distinct from 'array'
         or jsonb_array_length(p_body -> 'prizes') > v_most then
        return null;
      end if;
      for v_item in select value from jsonb_array_elements(p_body -> 'prizes') loop
        v_text := public.wall_line(v_item, 80);
        if v_text is null then return null; end if;
        v_list := v_list || to_jsonb(v_text);
      end loop;
      v_out := jsonb_build_object('prizes', v_list);
    when 'mood' then
      if (p_body - array['mood', 'colour', 'number', 'month', 'snack', 'resolution', 'no', 'note']) <> '{}'::jsonb then return null; end if;
      v_out := '{}'::jsonb;
      foreach v_key in array array['mood', 'colour', 'month', 'snack', 'resolution'] loop
        v_text := public.wall_line(p_body -> v_key, 80);
        if v_text is null then return null; end if;
        v_out := v_out || jsonb_build_object(v_key, v_text);
      end loop;
      if jsonb_typeof(p_body -> 'number') is distinct from 'number' or (p_body ->> 'number') !~ '^[0-9]{1,2}$'
         or (p_body ->> 'number')::int < 1
         or jsonb_typeof(p_body -> 'no') is distinct from 'string' or (p_body ->> 'no') !~ '^[0-9]{4}$' then
        return null;
      end if;
      v_out := v_out || jsonb_build_object('number', (p_body ->> 'number')::int, 'no', p_body ->> 'no');
    else
      return null;
  end case;
  if v_note is not null then v_out := v_out || jsonb_build_object('note', v_note); end if;
  return v_out;
end;
$$;

-- The wall as one guest sees it: up to 60 live pins, newest first (older ones from p_before on), with
-- the guest's own pins still waiting for the host. Never a poster's device hash; "mine" marks the
-- guest's own. {"ok":true,"posts":[…],"more":bool}, or {"ok":false,"error":"closed" | "guests"}.
create or replace function public.wall_list(p_slug text, p_secret text, p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_id uuid;
  v_exp jsonb;
  v_visitor text;
  v_posts jsonb;
  v_oldest timestamptz;
  v_count int;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  select id, experience into v_id, v_exp from public.invites
  where slug = p_slug and status = 'published' and design = 'The Midnight Club';
  if v_id is null or (v_exp #> '{wall,on}') = 'false'::jsonb then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  if p_secret ~ '^[0-9a-f]{32}$' then v_visitor := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'); end if;
  -- The host may keep the wall for guests who have said yes.
  if v_exp #>> '{wall,who}' = 'guests' and not exists (
    select 1 from public.rsvps where invite_id = v_id and visitor = v_visitor and resp = 'yes') then
    return '{"ok":false,"error":"guests"}'::jsonb;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'name', p.name, 'kind', p.kind, 'body', p.body, 'photo', p.photo, 'status', p.status,
           'at', p.created_at, 'mine', coalesce(p.visitor = v_visitor, false)) order by p.created_at desc, p.id desc), '[]'::jsonb),
         min(p.created_at), count(*)
    into v_posts, v_oldest, v_count
  from (
    select w.* from public.wall_posts w
    where w.invite_id = v_id
      and (w.status = 'live' or (w.status = 'pending' and w.visitor = v_visitor))
      and (p_before is null or w.created_at < p_before)
    order by w.created_at desc, w.id desc
    limit 60
  ) p;
  return jsonb_build_object('ok', true, 'posts', v_posts, 'more', v_count = 60 and exists (
    select 1 from public.wall_posts w
    where w.invite_id = v_id and w.created_at < v_oldest
      and (w.status = 'live' or (w.status = 'pending' and w.visitor = v_visitor))));
end;
$$;

-- A guest pins a result or a wish. p_photo is a place club_upload_ok handed this guest in the last hour,
-- with the file already there. Pins with a photo wait for the host, as every pin does when the host
-- asks. Returns {"ok":true,"id":…,"status":"live" | "pending"} or {"ok":false,"error":"closed" |
-- "invalid" | "guests" | "link" | "words" | "photos" | "busy"}.
create or replace function public.wall_post(
  p_slug text, p_secret text, p_name text, p_kind text, p_body jsonb, p_photo text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_exp jsonb;
  v_visitor text;
  v_name text := btrim(left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:][:space:]]+', ' ', 'g')), 32));
  v_body jsonb;
  v_text text;
  v_problem text;
  v_status text;
  v_post uuid;
  v_there boolean;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  select id, experience into v_id, v_exp from public.invites
  where slug = p_slug and status = 'published' and design = 'The Midnight Club';
  if v_id is null or (v_exp #> '{wall,on}') = 'false'::jsonb then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  if p_secret is null or p_secret !~ '^[0-9a-f]{32}$' or v_name = '' then return '{"ok":false,"error":"invalid"}'::jsonb; end if;
  v_visitor := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
  if v_exp #>> '{wall,who}' = 'guests' and not exists (
    select 1 from public.rsvps where invite_id = v_id and visitor = v_visitor and resp = 'yes') then
    return '{"ok":false,"error":"guests"}'::jsonb;
  end if;

  v_body := public.wall_clean(p_kind, p_body);
  if v_body is null then return '{"ok":false,"error":"invalid"}'::jsonb; end if;
  -- Every word on the card is checked, the name too (a stall's result is only what the browser says).
  select string_agg(j #>> '{}', ' ') into v_text from jsonb_path_query(v_body, 'lax $.**') as q(j) where jsonb_typeof(j) = 'string';
  v_problem := public.wall_problem(v_name || E'\n' || coalesce(v_text, ''));
  if v_problem is not null then return jsonb_build_object('ok', false, 'error', v_problem); end if;

  if p_photo is not null then
    if (v_exp #> '{wall,photos}') = 'false'::jsonb then return '{"ok":false,"error":"photos"}'::jsonb; end if;
    if not exists (select 1 from public.club_uploads
                   where path = p_photo and invite_id = v_id and visitor = v_visitor and post_id is null
                     and gone_at is null and created_at > now() - interval '1 hour') then
      return '{"ok":false,"error":"invalid"}'::jsonb;
    end if;
    -- The file itself must be there, where this database can see Supabase Storage.
    begin
      execute 'select exists (select 1 from storage.objects where bucket_id = ''wall-photos'' and name = $1)' into v_there using p_photo;
      if not v_there then return '{"ok":false,"error":"invalid"}'::jsonb; end if;
    exception when undefined_table or invalid_schema_name or insufficient_privilege then
      null;
    end;
  end if;

  -- Flood guard: ten pins an hour from one device, four hundred an hour on one wall, five thousand in all.
  delete from public.club_hits where invite_id = v_id and created_at < now() - interval '2 hours';
  if (select count(*) from public.club_hits
      where invite_id = v_id and visitor = v_visitor and kind = 'pin' and created_at > now() - interval '1 hour') >= 10
     or (select count(*) from public.club_hits
      where invite_id = v_id and kind = 'pin' and created_at > now() - interval '1 hour') >= 400
     or (select count(*) from public.wall_posts where invite_id = v_id) >= 5000 then
    return '{"ok":false,"error":"busy"}'::jsonb;
  end if;
  insert into public.club_hits (invite_id, visitor, kind) values (v_id, v_visitor, 'pin');

  v_status := case when p_photo is not null or v_exp #>> '{wall,approve}' = 'all' then 'pending' else 'live' end;
  insert into public.wall_posts (invite_id, visitor, name, kind, body, photo, status)
  values (v_id, v_visitor, v_name, p_kind, v_body, p_photo, v_status)
  returning id into v_post;
  if p_photo is not null then update public.club_uploads set post_id = v_post where path = p_photo; end if;
  return jsonb_build_object('ok', true, 'id', v_post, 'status', v_status);
end;
$$;

-- A guest takes down their own pin (whatever has become of the invitation since). Returns
-- {"ok":true,"photo":… or null} so the site can clear the photo away, or {"ok":false}.
create or replace function public.wall_remove(p_slug text, p_secret text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_photo text;
  v_done boolean;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' or p_secret is null or p_secret !~ '^[0-9a-f]{32}$' or p_id is null then
    return '{"ok":false}'::jsonb;
  end if;
  delete from public.wall_posts w using public.invites i
  where w.id = p_id and w.visitor = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') and i.id = w.invite_id and i.slug = p_slug
  returning w.photo, true into v_photo, v_done;
  if v_done is null then return '{"ok":false}'::jsonb; end if;
  return jsonb_build_object('ok', true, 'photo', v_photo);
end;
$$;

-- However a pin goes (its guest, its host, an admin), its photo may then be cleared away.
create or replace function public.wall_post_gone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.photo is not null then
    update public.club_uploads set gone_at = now() where path = old.photo and gone_at is null;
  end if;
  return null;
end;
$$;
drop trigger if exists wall_post_gone on public.wall_posts;
create trigger wall_post_gone after delete on public.wall_posts for each row execute function public.wall_post_gone();

-- A place for a guest's photo: {"ok":true,"path":"<invite id>/<random>.<ext>","stale":[…]} or
-- {"ok":false,"error":"closed" | "photos" | "invalid" | "guests" | "busy"}. Five an hour from one device,
-- two hundred a day on one wall, a thousand kept. "stale" lists up to twenty files the site may clear
-- away (their pins were deleted, they were never pinned, or their invitation was deleted); their records
-- go a day later, once the files are gone (straight away for a deleted invitation's).
create or replace function public.club_upload_ok(p_slug text, p_secret text, p_ext text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_exp jsonb;
  v_visitor text;
  v_path text;
  v_stale jsonb := '[]'::jsonb;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  select id, experience into v_id, v_exp from public.invites
  where slug = p_slug and status = 'published' and design = 'The Midnight Club';
  if v_id is null or (v_exp #> '{wall,on}') = 'false'::jsonb then return '{"ok":false,"error":"closed"}'::jsonb; end if;
  if (v_exp #> '{wall,photos}') = 'false'::jsonb then return '{"ok":false,"error":"photos"}'::jsonb; end if;
  if p_secret is null or p_secret !~ '^[0-9a-f]{32}$' or p_ext is null or p_ext not in ('jpg', 'webp') then
    return '{"ok":false,"error":"invalid"}'::jsonb;
  end if;
  v_visitor := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
  if v_exp #>> '{wall,who}' = 'guests' and not exists (
    select 1 from public.rsvps where invite_id = v_id and visitor = v_visitor and resp = 'yes') then
    return '{"ok":false,"error":"guests"}'::jsonb;
  end if;
  if (select count(*) from public.club_uploads
      where invite_id = v_id and visitor = v_visitor and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.club_uploads where invite_id = v_id and created_at > now() - interval '1 day') >= 200
     or (select count(*) from public.club_uploads where invite_id = v_id and gone_at is null) >= 1000 then
    return '{"ok":false,"error":"busy"}'::jsonb;
  end if;
  v_path := v_id::text || '/' || gen_random_uuid()::text || '.' || p_ext;
  insert into public.club_uploads (path, invite_id, visitor) values (v_path, v_id, v_visitor);

  -- Housekeeping, where this database can see Supabase Storage.
  begin
    execute $q$
      select coalesce(jsonb_agg(s.path), '[]'::jsonb) from (
        select u.path from public.club_uploads u
        where (u.invite_id = $1 or u.invite_id is null)
          and (u.invite_id is null or u.gone_at is not null or (u.post_id is null and u.created_at < now() - interval '1 hour'))
          and exists (select 1 from storage.objects o where o.bucket_id = 'wall-photos' and o.name = u.path)
        limit 20) s $q$ into v_stale using v_id;
    execute $q$
      delete from public.club_uploads u
      where (u.invite_id = $1 or u.invite_id is null)
        and (u.invite_id is null or (u.created_at < now() - interval '1 day' and (u.gone_at is not null or u.post_id is null)))
        and not exists (select 1 from storage.objects o where o.bucket_id = 'wall-photos' and o.name = u.path) $q$ using v_id;
  exception when undefined_table or invalid_schema_name or insufficient_privilege then
    v_stale := '[]'::jsonb;
  end;
  return jsonb_build_object('ok', true, 'path', v_path, 'stale', v_stale);
end;
$$;

-- Storage's checks for the wall-photos bucket (guests cannot read club_uploads themselves): a place
-- handed out in the last fifteen minutes; a photo whose pin or invitation is gone, or that was never
-- pinned within the hour; a photo on one of the signed-in host's walls (or any, for an admin).
create or replace function public.club_upload_ticket(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_uploads
                 where path = p_name and invite_id is not null and gone_at is null and created_at > now() - interval '15 minutes');
$$;
create or replace function public.club_upload_gone(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_uploads
                 where path = p_name
                   and (invite_id is null or gone_at is not null or (post_id is null and created_at < now() - interval '1 hour')));
$$;
create or replace function public.club_photo_host(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then exists (select 1 from public.invites i
                           where i.id = split_part(p_name, '/', 1)::uuid and i.owner = auth.uid())
              else false end
      or public.is_admin();
$$;

-- Guests' photos for the wall, in a public bucket (everyone sees a live pin's photo by its address),
-- one folder per invitation: JPEG or WebP, at most 3 MB (the browser shrinks them first, which also
-- drops where they were taken). Skipped where Supabase Storage is not installed.
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'Supabase Storage is not installed here: skipping the wall-photos bucket.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('wall-photos', 'wall-photos', true, 3145728, array['image/jpeg', 'image/webp'])
  on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "wall photos: guests add a photo where they were told" on storage.objects;
  create policy "wall photos: guests add a photo where they were told" on storage.objects for insert to anon, authenticated
    with check (bucket_id = 'wall-photos' and public.club_upload_ticket(name));
  drop policy if exists "wall photos: new and cleared photos are visible" on storage.objects;
  create policy "wall photos: new and cleared photos are visible" on storage.objects for select to anon, authenticated
    using (bucket_id = 'wall-photos' and (public.club_upload_ticket(name) or public.club_upload_gone(name)));
  drop policy if exists "wall photos: anyone clears away removed photos" on storage.objects;
  create policy "wall photos: anyone clears away removed photos" on storage.objects for delete to anon, authenticated
    using (bucket_id = 'wall-photos' and public.club_upload_gone(name));
  drop policy if exists "wall photos: hosts and admins see files" on storage.objects;
  create policy "wall photos: hosts and admins see files" on storage.objects for select to authenticated
    using (bucket_id = 'wall-photos' and public.club_photo_host(name));
  drop policy if exists "wall photos: hosts and admins remove files" on storage.objects;
  create policy "wall photos: hosts and admins remove files" on storage.objects for delete to authenticated
    using (bucket_id = 'wall-photos' and public.club_photo_host(name));
end;
$$;

-- Hosts' own music and sounds for The Midnight Club, in a public bucket (guests' browsers play them by their
-- address), one folder per host named after their user id: MP3, M4A, Ogg or WAV, at most 4 MB (the site
-- checks each file's first bytes before storing it). Hosts add and remove files only in their own folder,
-- and not while on hold; admins can remove any file. Skipped where Supabase Storage is not installed.
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'Supabase Storage is not installed here: skipping the invite-audio bucket.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('invite-audio', 'invite-audio', true, 4194304, array['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav'])
  on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "invite audio: hosts add to their folder" on storage.objects;
  create policy "invite audio: hosts add to their folder" on storage.objects for insert to authenticated
    with check (bucket_id = 'invite-audio' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_blocked()));
  drop policy if exists "invite audio: hosts and admins see files" on storage.objects;
  create policy "invite audio: hosts and admins see files" on storage.objects for select to authenticated
    using (bucket_id = 'invite-audio' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
  drop policy if exists "invite audio: hosts and admins remove files" on storage.objects;
  create policy "invite audio: hosts and admins remove files" on storage.objects for delete to authenticated
    using (bucket_id = 'invite-audio' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
end;
$$;

-- Who may call these.
revoke all on function public.wall_problem(text) from public, anon, authenticated;
revoke all on function public.wall_line(jsonb, int) from public, anon, authenticated;
revoke all on function public.wall_clean(text, jsonb) from public, anon, authenticated;
revoke all on function public.wall_post_gone() from public, anon, authenticated;
revoke all on function public.wall_list(text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.wall_post(text, text, text, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.wall_remove(text, text, uuid) from public, anon, authenticated;
revoke all on function public.club_upload_ok(text, text, text) from public, anon, authenticated;
revoke all on function public.club_upload_ticket(text) from public, anon, authenticated;
revoke all on function public.club_upload_gone(text) from public, anon, authenticated;
revoke all on function public.club_photo_host(text) from public, anon, authenticated;
grant execute on function public.wall_list(text, text, timestamptz), public.wall_post(text, text, text, text, jsonb, text),
  public.wall_remove(text, text, uuid), public.club_upload_ok(text, text, text) to anon, authenticated;
grant execute on function public.club_upload_ticket(text), public.club_upload_gone(text) to anon, authenticated;
grant execute on function public.club_photo_host(text) to authenticated;

-- Make the API notice the changes straight away.
notify pgrst, 'reload schema';
