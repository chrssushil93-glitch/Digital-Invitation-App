-- Nimantran: complete database setup. Safe to run more than once.
-- Supabase dashboard -> SQL Editor -> New query -> paste ALL of this file -> Run.
-- Then open <your site>/api/health: every line should say "ok".
--
-- Make yourself an admin (once, after signing up on the site):
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;

-- ================================================================ tables

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  n1 text not null check (char_length(n1) between 1 and 80),
  n2 text not null default '' check (char_length(n2) <= 80),
  occ text not null default 'wedding',
  lang text not null default 'en',
  date_text text not null default '' check (char_length(date_text) <= 60),
  time_text text not null default '' check (char_length(time_text) <= 40),
  venue text not null default '' check (char_length(venue) <= 160),
  msg text not null default '' check (char_length(msg) <= 500),
  design text not null,
  created_at timestamptz not null default now()
);

-- The invitation's language: one of the thirteen in lib/langs.ts (also supabase/migrations/2026-12-21-languages.sql).
alter table public.invites drop constraint if exists invites_lang_check;
alter table public.invites add constraint invites_lang_check
  check (lang in ('en','hi','mr','gu','ta','kn','te','ml','bn','pa','es','es-MX','de'));

-- Payment state. A new invitation is a draft; it goes live (guests can open it)
-- only after the host pays. Invitations made before payments existed stay live.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'invites' and column_name = 'status'
  ) then
    alter table public.invites
      add column status text not null default 'published' check (status in ('draft', 'published'));
    alter table public.invites alter column status set default 'draft';
  end if;
end
$$;
alter table public.invites add column if not exists paid_amount int;          -- rupees paid
alter table public.invites add column if not exists published_at timestamptz;
alter table public.invites add column if not exists publish_source text;      -- payment | free | admin (empty: before payments)
alter table public.invites add column if not exists offline_reason text;      -- why the site team took it offline
-- The host's font for the names (an id from lib/fonts.ts); empty means the design's own font.
alter table public.invites add column if not exists font text not null default '' check (char_length(font) <= 40);
-- The host's own arrangement of the card: text sizes and places, their photos (lib/layout.ts checks it before saving).
alter table public.invites add column if not exists layout jsonb not null default '{}'::jsonb;
-- It holds text, ornaments, stickers, icons, shapes and photos the host adds.
alter table public.invites drop constraint if exists invites_layout_check;
alter table public.invites add constraint invites_layout_check check (jsonb_typeof(layout) = 'object' and pg_column_size(layout) <= 65536);
-- Structured details (lib/details.ts checks them before saving): the main date and time as a date and a
-- clock time (the card's own wording stays in date_text / time_text), hosts, address, map link, dress
-- code, the date replies are due, and whom guests can call.
alter table public.invites add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.invites drop constraint if exists invites_details_check;
alter table public.invites add constraint invites_details_check check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 8192);
-- The Midnight Club's settings (lib/club.ts checks them before saving): every word a guest reads, the
-- colours, the stalls and their prizes. Empty for every other design.
alter table public.invites add column if not exists experience jsonb not null default '{}'::jsonb;
alter table public.invites drop constraint if exists invites_experience_check;
alter table public.invites add constraint invites_experience_check check (jsonb_typeof(experience) = 'object' and pg_column_size(experience) <= 65536);
-- "suspended": taken offline by the site team. Guests cannot open it.
alter table public.invites drop constraint if exists invites_status_check;
alter table public.invites add constraint invites_status_check check (status in ('draft', 'published', 'suspended'));
create index if not exists invites_owner_idx on public.invites (owner, created_at desc);
create index if not exists invites_status_idx on public.invites (status, created_at desc);

-- The functions of an event (Mehendi, Haldi, Sangeet, Wedding, Reception…), in order.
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

-- Earlier copies of an invitation, to look back at and restore (invite_snapshot keeps 30 per invitation).
create table if not exists public.invite_versions (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  owner uuid not null references auth.users(id) on delete cascade,
  label text not null default '' check (char_length(label) <= 40),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 131072),
  created_at timestamptz not null default now()
);
create index if not exists invite_versions_invite_idx on public.invite_versions (invite_id, created_at desc);

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  name_key text not null,
  resp text not null check (resp in ('yes','maybe','no')),
  guests int not null default 1 check (guests between 1 and 20),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (invite_id, name_key)
);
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

create table if not exists public.views (
  id bigint generated always as identity primary key,
  invite_id uuid not null references public.invites(id) on delete cascade,
  visitor text not null check (char_length(visitor) <= 64),
  created_at timestamptz not null default now()
);
create index if not exists views_invite_idx on public.views (invite_id, created_at);

-- One row per Razorpay order. Written only by the server and by admins.
-- Orders are kept when their invitation or customer account is deleted.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid references public.invites(id) on delete set null,
  owner uuid references auth.users(id) on delete set null,
  order_id text not null unique,
  payment_id text unique,
  design text not null,
  amount int not null check (amount > 0),                 -- paise
  currency text not null default 'INR',
  status text not null default 'created',
  customer_email text,                                    -- copied in when the order is made
  invite_title text,
  note text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz
);
alter table public.payments alter column invite_id drop not null;
alter table public.payments alter column owner drop not null;
alter table public.payments add column if not exists customer_email text;
alter table public.payments add column if not exists invite_title text;
alter table public.payments add column if not exists note text not null default '';
alter table public.payments add column if not exists refunded_at timestamptz;
alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (status in ('created', 'paid', 'refunded'));
alter table public.payments drop constraint if exists payments_invite_id_fkey;
alter table public.payments add constraint payments_invite_id_fkey foreign key (invite_id) references public.invites(id) on delete set null;
alter table public.payments drop constraint if exists payments_owner_fkey;
alter table public.payments add constraint payments_owner_fkey foreign key (owner) references auth.users(id) on delete set null;
create index if not exists payments_invite_idx on public.payments (invite_id);
create index if not exists payments_owner_idx on public.payments (owner);
create index if not exists payments_status_idx on public.payments (status, created_at desc);

-- People who run the site.
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  added_by uuid
);

-- Customers put on hold by an admin: they cannot create, edit or publish.
create table if not exists public.blocked_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 300),
  blocked_at timestamptz not null default now(),
  blocked_by uuid
);

-- Everything the admin can change without a deploy: prices, templates, texts, payments mode.
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- Uploaded files such as the logo, served by the site at /api/brand/<name>.
create table if not exists public.site_assets (
  name text primary key check (name ~ '^[a-z0-9-]{1,40}$'),
  mime text not null check (mime in ('image/png', 'image/jpeg', 'image/webp', 'image/svg+xml')),
  data bytea not null check (octet_length(data) <= 1048576),
  updated_at timestamptz not null default now()
);

-- What each admin did, and when.
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid,
  admin_email text,
  action text not null,
  target text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);

-- ================================================================ who is signed in

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.is_blocked()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocked_users where user_id = auth.uid());
$$;

-- The signed-in person's own standing, for the site header and the studio.
create or replace function public.my_account()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', exists (select 1 from public.admins where user_id = auth.uid()),
    'blocked', exists (select 1 from public.blocked_users where user_id = auth.uid()),
    'reason', (select reason from public.blocked_users where user_id = auth.uid())
  );
$$;

-- ================================================================ row level security

alter table public.invites enable row level security;
alter table public.rsvps enable row level security;
alter table public.views enable row level security;
alter table public.payments enable row level security;
alter table public.admins enable row level security;
alter table public.blocked_users enable row level security;
alter table public.site_settings enable row level security;
alter table public.site_assets enable row level security;
alter table public.admin_log enable row level security;
alter table public.invite_events enable row level security;
alter table public.invite_versions enable row level security;

-- Hosts manage only their own invitations; a host on hold cannot create or edit.
drop policy if exists "owner reads invites" on public.invites;
drop policy if exists "owner inserts invites" on public.invites;
drop policy if exists "owner updates invites" on public.invites;
drop policy if exists "owner deletes invites" on public.invites;
create policy "owner reads invites" on public.invites for select to authenticated using (owner = auth.uid());
create policy "owner inserts invites" on public.invites for insert to authenticated
  with check (owner = auth.uid() and status = 'draft' and not public.is_blocked());
create policy "owner updates invites" on public.invites for update to authenticated
  using (owner = auth.uid() and not public.is_blocked()) with check (owner = auth.uid());
create policy "owner deletes invites" on public.invites for delete to authenticated using (owner = auth.uid());

-- Hosts read replies, views and payments of their own invitations.
drop policy if exists "owner reads rsvps" on public.rsvps;
drop policy if exists "owner reads views" on public.views;
drop policy if exists "owner reads payments" on public.payments;
create policy "owner reads rsvps" on public.rsvps for select to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = auth.uid()));
create policy "owner reads views" on public.views for select to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = auth.uid()));
create policy "owner reads payments" on public.payments for select to authenticated using (owner = auth.uid());
-- Hosts read the functions and versions of their own invitations; they change them only through
-- save_invite_events and invite_snapshot below, which check ownership and holds.
drop policy if exists "owner reads events" on public.invite_events;
drop policy if exists "owner reads versions" on public.invite_versions;
create policy "owner reads events" on public.invite_events for select to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = auth.uid()));
create policy "owner reads versions" on public.invite_versions for select to authenticated using (owner = auth.uid());

-- Site settings are public (prices, texts); only admin functions change them.
drop policy if exists "anyone reads settings" on public.site_settings;
create policy "anyone reads settings" on public.site_settings for select to anon, authenticated using (true);
-- admins, blocked_users, site_assets and admin_log have no policies: only the functions below reach them.

-- ================================================================ table access

grant usage on schema public to anon, authenticated, service_role;

-- Hosts may write only the invitation's text, design, font, layout and details. The payment columns
-- (status, paid_amount, published_at, publish_source, offline_reason) change only through
-- the functions below, so nobody can publish without paying.
-- Guests reach the tables only through the guest functions below; nobody gets truncate/trigger rights.
revoke all on public.invites, public.rsvps, public.views, public.payments from anon;
revoke truncate, references, trigger on public.invites, public.rsvps, public.views, public.payments from authenticated;
revoke insert, update on public.invites from anon, authenticated;
grant select, delete on public.invites to authenticated;
grant insert (owner, slug, n1, n2, occ, lang, date_text, time_text, venue, msg, design, font, layout, details, experience) on public.invites to authenticated;
grant update (n1, n2, occ, lang, date_text, time_text, venue, msg, design, font, layout, details, experience) on public.invites to authenticated;
revoke insert, update, delete on public.rsvps, public.views, public.payments from anon, authenticated;
grant select on public.rsvps, public.views, public.payments to authenticated;
revoke all on public.admins, public.blocked_users, public.site_assets, public.admin_log, public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant all on public.invites, public.rsvps, public.views, public.payments, public.admins, public.blocked_users,
  public.site_settings, public.site_assets, public.admin_log to service_role;
-- Functions and versions: read by their hosts, written only through the functions below.
revoke all on public.invite_events, public.invite_versions from anon;
revoke insert, update, delete, truncate, references, trigger on public.invite_events, public.invite_versions from authenticated;
grant select on public.invite_events, public.invite_versions to authenticated;
grant all on public.invite_events, public.invite_versions to service_role;

-- ================================================================ guest functions
-- Guests never touch the tables directly, and only see invitations that are paid for.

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

create or replace function public.submit_rsvp(
  p_slug text, p_name text, p_resp text, p_guests int, p_note text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_name text;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return false; end if;
  v_name := left(btrim(coalesce(p_name, '')), 80);
  if v_name = '' then return false; end if;
  if p_resp is null or p_resp not in ('yes', 'maybe', 'no') then return false; end if;

  select id into v_id from public.invites where slug = p_slug and status = 'published';
  if v_id is null then return false; end if;

  -- One reply per guest name per invitation; sending again updates it.
  insert into public.rsvps (invite_id, name, name_key, resp, guests, note, updated_at)
  values (
    v_id,
    v_name,
    lower(regexp_replace(v_name, '\s+', ' ', 'g')),
    p_resp,
    greatest(1, least(20, coalesce(p_guests, 1))),
    left(btrim(coalesce(p_note, '')), 300),
    now()
  )
  on conflict (invite_id, name_key) do update
    set name = excluded.name,
        resp = excluded.resp,
        guests = excluded.guests,
        note = excluded.note,
        updated_at = now();
  return true;
end;
$$;

create or replace function public.record_view(p_slug text, p_visitor text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_owner uuid;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{4,32}$' then return false; end if;
  if p_visitor is null or p_visitor = '' or char_length(p_visitor) > 64 then return false; end if;

  select id, owner into v_id, v_owner from public.invites where slug = p_slug and status = 'published';
  if v_id is null then return false; end if;

  -- The host previewing their own invitation is not a guest view.
  if auth.uid() is not null and auth.uid() = v_owner then return false; end if;

  -- Count one view per visitor per 30 minutes.
  if exists (
    select 1 from public.views
    where invite_id = v_id and visitor = p_visitor
      and created_at > now() - interval '30 minutes'
  ) then
    return true;
  end if;

  insert into public.views (invite_id, visitor) values (v_id, p_visitor);
  return true;
end;
$$;

-- The site's uploaded logo (anyone may read it).
create or replace function public.site_asset(p_name text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('mime', mime, 'data', encode(data, 'base64'), 'v', extract(epoch from updated_at)::bigint)
  from public.site_assets where name = p_name;
$$;

-- ================================================================ payments

-- Publishes the invitation an order paid for (internal).
create or replace function public.publish_for_payment(p_pay uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  p public.payments%rowtype;
  v_hold boolean;
begin
  select * into p from public.payments where id = p_pay;
  if not found or p.invite_id is null then return; end if;
  v_hold := exists (
    select 1 from public.blocked_users b join public.invites i on i.owner = b.user_id where i.id = p.invite_id
  );
  update public.invites
    set status = case when v_hold or status = 'suspended' then 'suspended' else 'published' end,
        offline_reason = case when v_hold then 'account on hold' else offline_reason end,
        design = p.design,
        paid_amount = greatest(coalesce(paid_amount, 0), p.amount / 100),
        published_at = coalesce(published_at, now()),
        publish_source = 'payment'
    where id = p.invite_id;
end;
$$;

-- Called only by the server, after it has checked Razorpay's signature.
-- Marks the order paid and publishes its invitation. Calling it again is harmless.
create or replace function public.confirm_payment(p_order_id text, p_payment_id text, p_amount int default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.payments%rowtype;
  v_slug text;
begin
  select * into p from public.payments where order_id = p_order_id for update;
  if not found then return null; end if;
  if p_amount is not null and p_amount <> p.amount then return null; end if;

  if p.status = 'created' then
    update public.payments set status = 'paid', payment_id = p_payment_id, paid_at = now() where id = p.id;
    perform public.publish_for_payment(p.id);
  end if;

  select slug into v_slug from public.invites where id = p.invite_id;
  return jsonb_build_object('invite_id', p.invite_id, 'owner', p.owner, 'slug', v_slug);
end;
$$;

-- Razorpay webhook: a refund went through.
create or replace function public.payment_refunded(p_payment_id text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.payments set status = 'refunded', refunded_at = coalesce(refunded_at, now())
    where payment_id = p_payment_id and status = 'paid';
  return found;
end;
$$;

-- Publishes a draft without payment, but only while the admin has made publishing free
-- (payments switched off, or this template priced at 0).
create or replace function public.publish_free(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v public.invites%rowtype;
  s jsonb;
begin
  if auth.uid() is null then raise exception 'Please sign in again.' using errcode = '42501'; end if;
  if public.is_blocked() then raise exception 'Your account is on hold.' using errcode = '42501'; end if;
  select * into v from public.invites where id = p_id and owner = auth.uid() for update;
  if not found then return null; end if;
  if v.status <> 'draft' then return jsonb_build_object('status', v.status, 'slug', v.slug); end if;
  select data into s from public.site_settings where id = 1;
  -- coalesce matters: a template without a price override must count as "not free", not as unknown.
  if not (coalesce(s ->> 'paymentsMode', 'razorpay') = 'free' or coalesce(s -> 'prices' ->> v.design, '') = '0') then
    raise exception 'This template needs payment.' using errcode = 'P0001';
  end if;
  update public.invites set status = 'published', published_at = coalesce(published_at, now()), publish_source = 'free'
    where id = p_id;
  return jsonb_build_object('status', 'published', 'slug', v.slug);
end;
$$;

-- ================================================================ the host's functions and history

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


-- ================================================================ the site server's payments key
-- The server records Razorpay orders and confirms payments with its own key (PAYMENTS_DB_SECRET),
-- not the all-powerful Supabase service role key. Only the key's SHA-256 hash is stored here, and
-- the key opens nothing but the three functions below. An admin links it from Admin -> Settings.

create table if not exists public.server_keys (
  name text primary key,
  hash text not null check (hash ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);
alter table public.server_keys enable row level security;
revoke all on public.server_keys from anon, authenticated;
grant all on public.server_keys to service_role;

create or replace function public.server_key_ok(p_secret text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    char_length(coalesce(p_secret, '')) >= 32
    and encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') = (select hash from public.server_keys where name = 'payments'),
    false);
$$;

create or replace function public.server_record_order(p_secret text, p_invite uuid, p_owner uuid, p_order_id text,
  p_design text, p_amount int, p_email text default '', p_title text default '')
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.server_key_ok(p_secret) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  insert into public.payments (invite_id, owner, order_id, design, amount, currency, customer_email, invite_title)
    values (p_invite, p_owner, p_order_id, p_design, p_amount, 'INR', nullif(btrim(coalesce(p_email, '')), ''), nullif(btrim(coalesce(p_title, '')), ''));
  return true;
end;
$$;

create or replace function public.server_confirm_payment(p_secret text, p_order_id text, p_payment_id text, p_amount int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.server_key_ok(p_secret) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  return public.confirm_payment(p_order_id, p_payment_id, p_amount);
end;
$$;

create or replace function public.server_payment_refunded(p_secret text, p_payment_id text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.server_key_ok(p_secret) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  return public.payment_refunded(p_payment_id);
end;
$$;

-- ================================================================ admin functions
-- Every one starts with admin_guard(), so only people in public.admins can use them.

create or replace function public.admin_guard()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.admin_note(p_action text, p_target text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_log (admin_id, admin_email, action, target, details)
  select auth.uid(), (select email from auth.users where id = auth.uid()), p_action, coalesce(p_target, ''),
         coalesce(p_details, '{}'::jsonb);
$$;

-- Dashboard numbers. Days are counted in Indian time.
create or replace function public.admin_overview(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_days int := greatest(1, least(coalesce(p_days, 30), 365));
  v_from date := (now() at time zone 'Asia/Kolkata')::date - (greatest(1, least(coalesce(p_days, 30), 365)) - 1);
  v_since timestamptz;
  v_out jsonb;
begin
  perform public.admin_guard();
  v_since := v_from::timestamp at time zone 'Asia/Kolkata';
  select jsonb_build_object(
    'days', v_days,
    'from', v_from,
    'revenue_total', coalesce((select sum(amount) from public.payments where status = 'paid'), 0),
    'revenue_period', coalesce((select sum(amount) from public.payments where status = 'paid' and paid_at >= v_since), 0),
    'orders_period', (select count(*) from public.payments where status = 'paid' and paid_at >= v_since),
    'orders_paid', (select count(*) from public.payments where status = 'paid'),
    'orders_unpaid', (select count(*) from public.payments where status = 'created'),
    'orders_refunded', (select count(*) from public.payments where status = 'refunded'),
    'refunds_total', coalesce((select sum(amount) from public.payments where status = 'refunded'), 0),
    'customers', (select count(*) from auth.users),
    'customers_period', (select count(*) from auth.users where created_at >= v_since),
    'customers_paying', (select count(distinct owner) from public.payments where status = 'paid'),
    'customers_blocked', (select count(*) from public.blocked_users),
    'invites', (select count(*) from public.invites),
    'invites_period', (select count(*) from public.invites where created_at >= v_since),
    'invites_live', (select count(*) from public.invites where status = 'published'),
    'invites_draft', (select count(*) from public.invites where status = 'draft'),
    'invites_offline', (select count(*) from public.invites where status = 'suspended'),
    'views', (select count(*) from public.views),
    'views_period', (select count(*) from public.views where created_at >= v_since),
    'rsvps', (select count(*) from public.rsvps),
    'coming', coalesce((select sum(guests) from public.rsvps where resp = 'yes'), 0),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'd', g.d, 'revenue', coalesce(p.revenue, 0), 'orders', coalesce(p.orders, 0),
        'signups', coalesce(u.n, 0), 'invites', coalesce(i.n, 0)
      ) order by g.d), '[]'::jsonb)
      from (select v_from + k as d from generate_series(0, v_days - 1) k) g
      left join (select (paid_at at time zone 'Asia/Kolkata')::date as d, sum(amount) as revenue, count(*) as orders
                 from public.payments where status = 'paid' and paid_at >= v_since group by 1) p on p.d = g.d
      left join (select (created_at at time zone 'Asia/Kolkata')::date as d, count(*) as n
                 from auth.users where created_at >= v_since group by 1) u on u.d = g.d
      left join (select (created_at at time zone 'Asia/Kolkata')::date as d, count(*) as n
                 from public.invites where created_at >= v_since group by 1) i on i.d = g.d
    ),
    'top_designs', (
      select coalesce(jsonb_agg(t order by t.revenue desc, t.invites desc), '[]'::jsonb) from (
        select d.design, coalesce(i.invites, 0) as invites, coalesce(i.live, 0) as live,
               coalesce(p.revenue, 0) as revenue, coalesce(p.orders, 0) as orders
        from (select design from public.invites union select design from public.payments where status = 'paid') d
        left join (select design, count(*) as invites, count(*) filter (where status = 'published') as live
                   from public.invites group by design) i using (design)
        left join (select design, sum(amount) as revenue, count(*) as orders
                   from public.payments where status = 'paid' group by design) p using (design)
        order by coalesce(p.revenue, 0) desc, coalesce(i.invites, 0) desc
        limit 8
      ) t
    ),
    'recent_orders', (
      select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb) from (
        select p.order_id, p.status, p.amount, p.design, p.created_at, p.paid_at, p.owner, p.invite_id,
               coalesce(u.email, p.customer_email) as email,
               coalesce(nullif(concat_ws(' & ', i.n1, nullif(i.n2, '')), ''), p.invite_title) as title
        from public.payments p
        left join auth.users u on u.id = p.owner
        left join public.invites i on i.id = p.invite_id
        order by p.created_at desc limit 6
      ) r
    ),
    'recent_customers', (
      select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb) from (
        select u.id, u.email, u.created_at, (select count(*) from public.invites i where i.owner = u.id) as invites
        from auth.users u order by u.created_at desc limit 6
      ) r
    )
  ) into v_out;
  return v_out;
end;
$$;

-- Orders. p_status: '' (all), 'paid', 'created' (not paid yet), 'refunded'.
create or replace function public.admin_orders(p_status text default '', p_search text default '', p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_s text := coalesce(p_status, '');
  v_out jsonb;
begin
  perform public.admin_guard();
  with base as (
    select p.id, p.order_id, p.payment_id, p.status, p.amount, p.currency, p.design, p.note,
           p.created_at, p.paid_at, p.refunded_at, p.invite_id, p.owner,
           coalesce(u.email, p.customer_email) as email,
           coalesce(nullif(concat_ws(' & ', i.n1, nullif(i.n2, '')), ''), p.invite_title) as title,
           i.slug, i.status as invite_status
    from public.payments p
    left join auth.users u on u.id = p.owner
    left join public.invites i on i.id = p.invite_id
  ), filtered as (
    select * from base b
    where (v_s = '' or b.status = v_s)
      and (v_q is null or concat_ws(' ', b.order_id, b.payment_id, b.email, b.title, b.design) ilike '%' || v_q || '%')
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'paid_sum', coalesce((select sum(amount) from filtered where status = 'paid'), 0),
    'rows', coalesce((select jsonb_agg(r order by r.created_at desc) from (
      select * from filtered order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 25), 5000)) offset greatest(0, coalesce(p_offset, 0))
    ) r), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

-- Customers. p_filter: '' (all), 'paying', 'blocked', 'admins'.
create or replace function public.admin_customers(p_filter text default '', p_search text default '', p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_f text := coalesce(p_filter, '');
  v_out jsonb;
begin
  perform public.admin_guard();
  with base as (
    select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at,
           coalesce(u.raw_app_meta_data ->> 'provider', 'email') as provider,
           exists (select 1 from public.admins a where a.user_id = u.id) as is_admin,
           exists (select 1 from public.blocked_users b where b.user_id = u.id) as blocked
    from auth.users u
    where v_q is null or coalesce(u.email, '') ilike '%' || v_q || '%' or u.id::text = v_q
  ), filtered as (
    select b.* from base b
    where v_f = '' or (v_f = 'admins' and b.is_admin) or (v_f = 'blocked' and b.blocked)
       or (v_f = 'paying' and exists (select 1 from public.payments p where p.owner = b.id and p.status = 'paid'))
  ), pagerows as (
    select * from filtered order by created_at desc
    limit greatest(1, least(coalesce(p_limit, 25), 5000)) offset greatest(0, coalesce(p_offset, 0))
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'rows', coalesce((select jsonb_agg(r order by r.created_at desc) from (
      select pr.*,
        (select count(*) from public.invites i where i.owner = pr.id) as invites,
        (select count(*) from public.invites i where i.owner = pr.id and i.status = 'published') as live,
        coalesce((select sum(p.amount) from public.payments p where p.owner = pr.id and p.status = 'paid'), 0) as spent
      from pagerows pr
    ) r), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

create or replace function public.admin_customer(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'user', jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at,
      'last_sign_in_at', u.last_sign_in_at, 'email_confirmed_at', u.email_confirmed_at,
      'provider', coalesce(u.raw_app_meta_data ->> 'provider', 'email')),
    'is_admin', exists (select 1 from public.admins a where a.user_id = u.id),
    'is_self', u.id = auth.uid(),
    'blocked', (select jsonb_build_object('reason', b.reason, 'blocked_at', b.blocked_at)
                from public.blocked_users b where b.user_id = u.id),
    'spent', coalesce((select sum(amount) from public.payments where owner = u.id and status = 'paid'), 0),
    'invites', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select i.id, i.slug, i.n1, i.n2, i.occ, i.design, i.status, i.date_text, i.created_at, i.published_at,
             (select count(*) from public.views v where v.invite_id = i.id) as views,
             (select count(*) from public.rsvps r where r.invite_id = i.id) as replies
      from public.invites i where i.owner = u.id
    ) x), '[]'::jsonb),
    'orders', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select p.order_id, p.payment_id, p.status, p.amount, p.design, p.created_at, p.paid_at, p.invite_id,
             coalesce(p.invite_title, '') as title
      from public.payments p where p.owner = u.id
    ) x), '[]'::jsonb)
  ) into v_out
  from auth.users u where u.id = p_user;
  return v_out;
end;
$$;

-- Invitations. p_status: '' (all), 'draft', 'published', 'suspended'.
create or replace function public.admin_invites(p_status text default '', p_search text default '', p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_s text := coalesce(p_status, '');
  v_out jsonb;
begin
  perform public.admin_guard();
  with filtered as (
    select i.id, i.slug, i.n1, i.n2, i.occ, i.lang, i.design, i.status, i.date_text, i.venue,
           i.created_at, i.published_at, i.publish_source, i.paid_amount, i.offline_reason, i.owner,
           u.email
    from public.invites i left join auth.users u on u.id = i.owner
    where (v_s = '' or i.status = v_s)
      and (v_q is null or concat_ws(' ', i.n1, i.n2, i.slug, i.venue, i.design, u.email) ilike '%' || v_q || '%')
  ), pagerows as (
    select * from filtered order by created_at desc
    limit greatest(1, least(coalesce(p_limit, 25), 5000)) offset greatest(0, coalesce(p_offset, 0))
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'rows', coalesce((select jsonb_agg(r order by r.created_at desc) from (
      select pr.*,
        (select count(*) from public.views v where v.invite_id = pr.id) as views,
        (select count(*) from public.rsvps r where r.invite_id = pr.id) as replies,
        coalesce((select sum(guests) from public.rsvps r where r.invite_id = pr.id and r.resp = 'yes'), 0) as coming
      from pagerows pr
    ) r), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

create or replace function public.admin_invite(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'invite', to_jsonb(i),
    'owner_email', (select email from auth.users where id = i.owner),
    'owner_blocked', exists (select 1 from public.blocked_users where user_id = i.owner),
    'views', (select count(*) from public.views where invite_id = i.id),
    'visitors', (select count(distinct visitor) from public.views where invite_id = i.id),
    'last_view', (select max(created_at) from public.views where invite_id = i.id),
    'rsvps', coalesce((select jsonb_agg(r order by r.updated_at desc) from (
      select name, resp, guests, note, updated_at from public.rsvps where invite_id = i.id
    ) r), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(p order by p.created_at desc) from (
      select order_id, payment_id, status, amount, design, created_at, paid_at, refunded_at
      from public.payments where invite_id = i.id
    ) p), '[]'::jsonb)
  ) into v_out
  from public.invites i where i.id = p_id;
  return v_out;
end;
$$;

-- p_action: 'publish' (go live without payment), 'suspend' (take offline), 'restore', 'draft'.
create or replace function public.admin_invite_action(p_id uuid, p_action text, p_reason text default '')
returns text language plpgsql security definer set search_path = public as $$
declare
  v public.invites%rowtype;
  v_hold boolean;
begin
  perform public.admin_guard();
  select * into v from public.invites where id = p_id for update;
  if not found then raise exception 'That invitation no longer exists.' using errcode = 'P0002'; end if;
  v_hold := exists (select 1 from public.blocked_users where user_id = v.owner);

  if p_action in ('publish', 'restore') then
    if v.status = 'published' then return v.status; end if;
    if v_hold then raise exception 'This customer is on hold. Lift the hold first.' using errcode = 'P0001'; end if;
    update public.invites
      set status = 'published', offline_reason = null, published_at = coalesce(published_at, now()),
          publish_source = coalesce(publish_source, 'admin')
      where id = p_id;
  elsif p_action = 'suspend' then
    if v.status <> 'published' then raise exception 'Only a live invitation can be taken offline.' using errcode = 'P0001'; end if;
    update public.invites set status = 'suspended', offline_reason = nullif(left(btrim(coalesce(p_reason, '')), 300), '')
      where id = p_id;
  elsif p_action = 'draft' then
    if v.status = 'draft' then return v.status; end if;
    update public.invites set status = 'draft', offline_reason = null, publish_source = null where id = p_id;
  else
    raise exception 'Unknown action.' using errcode = '22023';
  end if;

  perform public.admin_note('invite.' || p_action, concat_ws(' & ', v.n1, nullif(v.n2, '')) || ' (' || v.slug || ')',
    jsonb_build_object('invite_id', p_id, 'from', v.status, 'reason', nullif(btrim(coalesce(p_reason, '')), '')));
  return (select status from public.invites where id = p_id);
end;
$$;

-- Admin edit of an invitation's text and design. Missing keys stay as they are.
-- "clear_photos": true takes the host's photos off the card, background and elements alike, and out of the copies
-- in its history, so a restore cannot bring them back (the site removes their files).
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

create or replace function public.admin_delete_invite(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.invites%rowtype;
  v_title text;
begin
  perform public.admin_guard();
  select * into v from public.invites where id = p_id for update;
  if not found then return; end if;
  v_title := concat_ws(' & ', v.n1, nullif(v.n2, ''));
  update public.payments set invite_title = coalesce(invite_title, v_title) where invite_id = p_id;
  delete from public.invites where id = p_id;
  perform public.admin_note('invite.delete', v_title || ' (' || v.slug || ')',
    jsonb_build_object('invite_id', p_id, 'owner', (select email from auth.users where id = v.owner)));
end;
$$;

-- Put a customer on hold (their live invitations go offline) or lift the hold.
create or replace function public.admin_set_blocked(p_user uuid, p_blocked boolean, p_reason text default '')
returns int language plpgsql security definer set search_path = public as $$
declare
  v_email text;
  v_n int := 0;
begin
  perform public.admin_guard();
  select email into v_email from auth.users where id = p_user;
  if not found then raise exception 'That customer no longer exists.' using errcode = 'P0002'; end if;
  if p_blocked then
    if p_user = auth.uid() then raise exception 'You cannot put your own account on hold.' using errcode = 'P0001'; end if;
    if exists (select 1 from public.admins where user_id = p_user) then
      raise exception 'Remove their admin access first.' using errcode = 'P0001';
    end if;
    insert into public.blocked_users (user_id, reason, blocked_by)
      values (p_user, left(btrim(coalesce(p_reason, '')), 300), auth.uid())
      on conflict (user_id) do update set reason = excluded.reason, blocked_at = now(), blocked_by = excluded.blocked_by;
    update public.invites set status = 'suspended', offline_reason = 'account on hold'
      where owner = p_user and status = 'published';
    get diagnostics v_n = row_count;
  else
    delete from public.blocked_users where user_id = p_user;
    update public.invites set status = 'published', offline_reason = null
      where owner = p_user and status = 'suspended' and offline_reason = 'account on hold';
    get diagnostics v_n = row_count;
  end if;
  perform public.admin_note(case when p_blocked then 'customer.hold' else 'customer.release' end, coalesce(v_email, p_user::text),
    jsonb_build_object('user_id', p_user, 'invitations', v_n, 'reason', nullif(btrim(coalesce(p_reason, '')), '')));
  return v_n;
end;
$$;

create or replace function public.admin_user_id(p_email text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  perform public.admin_guard();
  select id into v from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  return v;
end;
$$;

create or replace function public.admin_set_role(p_user uuid, p_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  perform public.admin_guard();
  select email into v_email from auth.users where id = p_user;
  if not found then raise exception 'That customer no longer exists.' using errcode = 'P0002'; end if;
  if p_admin then
    if exists (select 1 from public.blocked_users where user_id = p_user) then
      raise exception 'This customer is on hold. Lift the hold first.' using errcode = 'P0001';
    end if;
    insert into public.admins (user_id, added_by) values (p_user, auth.uid()) on conflict (user_id) do nothing;
  else
    if exists (select 1 from public.admins where user_id = p_user) and (select count(*) from public.admins) <= 1 then
      raise exception 'The site needs at least one admin.' using errcode = 'P0001';
    end if;
    delete from public.admins where user_id = p_user;
  end if;
  perform public.admin_note(case when p_admin then 'admin.add' else 'admin.remove' end, coalesce(v_email, p_user::text),
    jsonb_build_object('user_id', p_user));
end;
$$;

-- Deletes the account and everything it made. Orders stay, with the email kept on them.
create or replace function public.admin_delete_customer(p_user uuid, p_confirm text)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  perform public.admin_guard();
  select email into v_email from auth.users where id = p_user;
  if not found then raise exception 'That customer no longer exists.' using errcode = 'P0002'; end if;
  if p_user = auth.uid() then raise exception 'You cannot delete your own account here.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'Remove their admin access first.' using errcode = 'P0001';
  end if;
  if lower(btrim(coalesce(p_confirm, ''))) <> lower(coalesce(v_email, 'delete')) then
    raise exception 'Type the customer''s email exactly to confirm.' using errcode = 'P0001';
  end if;
  update public.payments set customer_email = coalesce(customer_email, v_email) where owner = p_user;
  update public.payments p set invite_title = coalesce(p.invite_title, concat_ws(' & ', i.n1, nullif(i.n2, '')))
    from public.invites i where i.id = p.invite_id and i.owner = p_user;
  delete from auth.users where id = p_user;
  perform public.admin_note('customer.delete', coalesce(v_email, p_user::text), jsonb_build_object('user_id', p_user));
end;
$$;

-- Orders by hand. p_action 'paid': confirmed elsewhere (Razorpay check, cash, bank transfer);
-- 'refunded': money returned in the Razorpay dashboard. p_unpublish moves the invitation back to draft.
create or replace function public.admin_payment_action(p_order_id text, p_action text, p_payment_id text default null,
  p_note text default '', p_unpublish boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare p public.payments%rowtype;
begin
  perform public.admin_guard();
  select * into p from public.payments where order_id = p_order_id for update;
  if not found then raise exception 'That order no longer exists.' using errcode = 'P0002'; end if;
  if p_action = 'paid' then
    if p.status <> 'created' then raise exception 'Only an unpaid order can be marked as paid.' using errcode = 'P0001'; end if;
    update public.payments
      set status = 'paid', paid_at = now(),
          payment_id = coalesce(nullif(btrim(coalesce(p_payment_id, '')), ''), payment_id),
          note = left(coalesce(nullif(btrim(coalesce(p_note, '')), ''), note), 300)
      where id = p.id;
    perform public.publish_for_payment(p.id);
  elsif p_action = 'refunded' then
    if p.status <> 'paid' then raise exception 'Only a paid order can be marked as refunded.' using errcode = 'P0001'; end if;
    update public.payments
      set status = 'refunded', refunded_at = now(), note = left(coalesce(nullif(btrim(coalesce(p_note, '')), ''), note), 300)
      where id = p.id;
    if p_unpublish and p.invite_id is not null then
      update public.invites set status = 'draft', publish_source = null, offline_reason = null
        where id = p.invite_id and status in ('published', 'suspended');
    end if;
  else
    raise exception 'Unknown action.' using errcode = '22023';
  end if;
  perform public.admin_note('order.' || p_action, p_order_id,
    jsonb_build_object('amount', p.amount, 'unpublish', p_unpublish, 'note', nullif(btrim(coalesce(p_note, '')), '')));
  return (select status from public.payments where id = p.id);
end;
$$;

create or replace function public.admin_save_settings(p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_old jsonb;
begin
  perform public.admin_guard();
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Settings must be an object.' using errcode = '22023';
  end if;
  select data into v_old from public.site_settings where id = 1 for update;
  v_old := coalesce(v_old, '{}'::jsonb);
  insert into public.site_settings (id, data, updated_at, updated_by) values (1, p_data, now(), auth.uid())
    on conflict (id) do update set data = excluded.data, updated_at = now(), updated_by = excluded.updated_by;
  perform public.admin_note('settings.save', 'site settings', jsonb_build_object('changed', (
    select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from (
      select key as k from jsonb_each(p_data) where value is distinct from v_old -> key
      union
      select key from jsonb_each(v_old) where not (p_data ? key)
    ) c)));
end;
$$;

create or replace function public.admin_save_asset(p_name text, p_mime text, p_b64 text)
returns bigint language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  insert into public.site_assets (name, mime, data, updated_at) values (p_name, p_mime, decode(p_b64, 'base64'), now())
    on conflict (name) do update set mime = excluded.mime, data = excluded.data, updated_at = now();
  perform public.admin_note('asset.upload', p_name, jsonb_build_object('mime', p_mime));
  return (select extract(epoch from updated_at)::bigint from public.site_assets where name = p_name);
end;
$$;

create or replace function public.admin_delete_asset(p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  delete from public.site_assets where name = p_name;
  perform public.admin_note('asset.delete', p_name, '{}'::jsonb);
end;
$$;

-- Links the server's payments key: stores its SHA-256 hash (never the key itself).
create or replace function public.admin_set_server_key(p_hash text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'That is not a key fingerprint.' using errcode = '22023'; end if;
  insert into public.server_keys (name, hash, updated_at) values ('payments', p_hash, now())
    on conflict (name) do update set hash = excluded.hash, updated_at = now();
  perform public.admin_note('payments.link', 'payments key', '{}'::jsonb);
end;
$$;

create or replace function public.admin_activity(p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'total', (select count(*) from public.admin_log),
    'rows', coalesce((select jsonb_agg(r order by r.created_at desc) from (
      select id, admin_email, action, target, details, created_at from public.admin_log
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 500)) offset greatest(0, coalesce(p_offset, 0))
    ) r), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

-- ================================================================ who may call what
-- Supabase grants new functions to anon and authenticated by default, so every grant here is explicit.

revoke all on function public.get_public_invite(text) from public, anon, authenticated;
revoke all on function public.submit_rsvp(text, text, text, int, text) from public, anon, authenticated;
revoke all on function public.record_view(text, text) from public, anon, authenticated;
revoke all on function public.site_asset(text) from public, anon, authenticated;
grant execute on function public.get_public_invite(text) to anon, authenticated;
grant execute on function public.submit_rsvp(text, text, text, int, text) to anon, authenticated;
grant execute on function public.record_view(text, text) to anon, authenticated;
grant execute on function public.site_asset(text) to anon, authenticated;

revoke all on function public.is_admin() from public, anon, authenticated;
revoke all on function public.is_blocked() from public, anon, authenticated;
revoke all on function public.my_account() from public, anon, authenticated;
revoke all on function public.publish_free(uuid) from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_blocked() to authenticated;
grant execute on function public.my_account() to authenticated;
grant execute on function public.publish_free(uuid) to authenticated;
revoke all on function public.save_invite_events(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.invite_snapshot(uuid, text, int) from public, anon, authenticated;
grant execute on function public.save_invite_events(uuid, jsonb) to authenticated;
grant execute on function public.invite_snapshot(uuid, text, int) to authenticated;
revoke all on function public.invite_history(uuid) from public, anon, authenticated;
revoke all on function public.version_layouts() from public, anon, authenticated;
grant execute on function public.invite_history(uuid) to authenticated;
grant execute on function public.version_layouts() to authenticated;

-- Server only (service role).
revoke all on function public.confirm_payment(text, text, int) from public, anon, authenticated;
revoke all on function public.payment_refunded(text) from public, anon, authenticated;
revoke all on function public.publish_for_payment(uuid) from public, anon, authenticated;
grant execute on function public.confirm_payment(text, text, int) to service_role;
grant execute on function public.payment_refunded(text) to service_role;

-- The site server, with its payments key (the key is checked inside each function).
revoke all on function public.server_key_ok(text) from public, anon, authenticated;
revoke all on function public.server_record_order(text, uuid, uuid, text, text, int, text, text) from public, anon, authenticated;
revoke all on function public.server_confirm_payment(text, text, text, int) from public, anon, authenticated;
revoke all on function public.server_payment_refunded(text, text) from public, anon, authenticated;
grant execute on function public.server_key_ok(text) to anon, authenticated;
grant execute on function public.server_record_order(text, uuid, uuid, text, text, int, text, text) to anon, authenticated;
grant execute on function public.server_confirm_payment(text, text, text, int) to anon, authenticated;
grant execute on function public.server_payment_refunded(text, text) to anon, authenticated;

-- Internal helpers: nobody calls these directly.
revoke all on function public.admin_guard() from public, anon, authenticated;
revoke all on function public.admin_note(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.invite_events_json(uuid) from public, anon, authenticated;

-- Admin functions: signed-in callers only, and each checks admin_guard() first.
revoke all on function public.admin_overview(int) from public, anon;
revoke all on function public.admin_orders(text, text, int, int) from public, anon;
revoke all on function public.admin_customers(text, text, int, int) from public, anon;
revoke all on function public.admin_customer(uuid) from public, anon;
revoke all on function public.admin_invites(text, text, int, int) from public, anon;
revoke all on function public.admin_invite(uuid) from public, anon;
revoke all on function public.admin_invite_layouts(uuid) from public, anon;
revoke all on function public.admin_invite_action(uuid, text, text) from public, anon;
revoke all on function public.admin_update_invite(uuid, jsonb) from public, anon;
revoke all on function public.admin_delete_invite(uuid) from public, anon;
revoke all on function public.admin_set_blocked(uuid, boolean, text) from public, anon;
revoke all on function public.admin_user_id(text) from public, anon;
revoke all on function public.admin_set_role(uuid, boolean) from public, anon;
revoke all on function public.admin_delete_customer(uuid, text) from public, anon;
revoke all on function public.admin_payment_action(text, text, text, text, boolean) from public, anon;
revoke all on function public.admin_save_settings(jsonb) from public, anon;
revoke all on function public.admin_save_asset(text, text, text) from public, anon;
revoke all on function public.admin_delete_asset(text) from public, anon;
revoke all on function public.admin_activity(int, int) from public, anon;
revoke all on function public.admin_set_server_key(text) from public, anon;
grant execute on function public.admin_overview(int), public.admin_orders(text, text, int, int),
  public.admin_customers(text, text, int, int), public.admin_customer(uuid), public.admin_invites(text, text, int, int),
  public.admin_invite(uuid), public.admin_invite_layouts(uuid), public.admin_invite_action(uuid, text, text), public.admin_update_invite(uuid, jsonb),
  public.admin_delete_invite(uuid), public.admin_set_blocked(uuid, boolean, text), public.admin_user_id(text),
  public.admin_set_role(uuid, boolean), public.admin_delete_customer(uuid, text),
  public.admin_payment_action(text, text, text, text, boolean), public.admin_save_settings(jsonb),
  public.admin_save_asset(text, text, text), public.admin_delete_asset(text), public.admin_activity(int, int),
  public.admin_set_server_key(text)
  to authenticated;

-- ================================================================ contact messages and reviews
-- Visitors send messages from /contact; hosts review the site on /reviews. Both are read and
-- managed only through the functions below (no table access for anon or signed-in users).

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 254),
  phone text not null default '' check (char_length(phone) <= 30),
  topic text not null default 'other' check (topic in ('invitation', 'payment', 'feedback', 'business', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'read')),
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_email_idx on public.contact_messages (email, created_at desc);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  occasion text not null default '' check (char_length(occasion) <= 20),
  rating int not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 10 and 800),
  verified boolean not null default false,          -- had a published invitation when writing
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz
);
create index if not exists reviews_status_idx on public.reviews (status, approved_at desc);

alter table public.contact_messages enable row level security;
alter table public.reviews enable row level security;
revoke all on public.contact_messages, public.reviews from anon, authenticated;
grant all on public.contact_messages, public.reviews to service_role;

-- Anyone may send a message. Returns 'ok', 'invalid' or 'busy' (too many messages in a short time).
create or replace function public.submit_contact(p_name text, p_email text, p_phone text, p_topic text, p_message text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := left(btrim(coalesce(p_name, '')), 80);
  v_msg text := left(btrim(coalesce(p_message, '')), 2000);
begin
  if v_name = '' or v_msg = '' or char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return 'invalid';
  end if;
  -- Flood guard: three messages an hour per address, thirty every ten minutes for the whole site.
  if (select count(*) from public.contact_messages where email = v_email and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.contact_messages where created_at > now() - interval '10 minutes') >= 30 then
    return 'busy';
  end if;
  insert into public.contact_messages (name, email, phone, topic, message, user_id)
  values (v_name, v_email, left(btrim(coalesce(p_phone, '')), 30),
          case when p_topic in ('invitation', 'payment', 'feedback', 'business', 'other') then p_topic else 'other' end,
          v_msg, auth.uid());
  return 'ok';
end;
$$;

-- Approved reviews for the public page: the name each host chose, never their email.
create or replace function public.get_reviews(p_limit int default 60, p_offset int default 0)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'count', (select count(*) from public.reviews where status = 'approved'),
    'average', (select round(avg(rating)::numeric, 1) from public.reviews where status = 'approved'),
    'rows', coalesce((select jsonb_agg(r order by r.approved_at desc nulls last) from (
      select id, name, occasion, rating, body, verified, approved_at
      from public.reviews where status = 'approved'
      order by approved_at desc nulls last
      limit greatest(1, least(coalesce(p_limit, 60), 200)) offset greatest(0, coalesce(p_offset, 0))
    ) r), '[]'::jsonb)
  );
$$;

-- The signed-in host's own review, to show its status and let them edit it.
create or replace function public.my_review()
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(r) from (
    select name, occasion, rating, body, status, updated_at from public.reviews where user_id = auth.uid()
  ) r;
$$;

-- One review per account; writing again replaces it and sends it back for approval.
-- Returns 'ok', 'signin', 'blocked' or 'invalid'.
create or replace function public.submit_review(p_name text, p_occasion text, p_rating int, p_body text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_name text := left(btrim(coalesce(p_name, '')), 60);
  v_body text := left(btrim(coalesce(p_body, '')), 800);
begin
  if auth.uid() is null then return 'signin'; end if;
  if public.is_blocked() then return 'blocked'; end if;
  if v_name = '' or p_rating is null or p_rating < 1 or p_rating > 5 or char_length(v_body) < 10 then return 'invalid'; end if;
  insert into public.reviews (user_id, name, occasion, rating, body, verified)
  values (auth.uid(), v_name, left(coalesce(p_occasion, ''), 20), p_rating, v_body,
          exists (select 1 from public.invites where owner = auth.uid() and status = 'published'))
  on conflict (user_id) do update
    set name = excluded.name, occasion = excluded.occasion, rating = excluded.rating, body = excluded.body,
        verified = excluded.verified, status = 'pending', updated_at = now(), approved_at = null;
  return 'ok';
end;
$$;

-- Admin: messages. p_status '' (all), 'new' or 'read'.
create or replace function public.admin_messages(p_status text default '', p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'total', (select count(*) from public.contact_messages where coalesce(p_status, '') = '' or status = p_status),
    'unread', (select count(*) from public.contact_messages where status = 'new'),
    'rows', coalesce((select jsonb_agg(m order by m.created_at desc) from (
      select id, name, email, phone, topic, message, status, created_at, user_id
      from public.contact_messages where coalesce(p_status, '') = '' or status = p_status
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 25), 500)) offset greatest(0, coalesce(p_offset, 0))
    ) m), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

-- p_action: 'read', 'unread' or 'delete'.
create or replace function public.admin_message_action(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare v public.contact_messages%rowtype;
begin
  perform public.admin_guard();
  select * into v from public.contact_messages where id = p_id;
  if not found then raise exception 'That message no longer exists.' using errcode = 'P0002'; end if;
  if p_action = 'read' then
    update public.contact_messages set status = 'read' where id = p_id;
  elsif p_action = 'unread' then
    update public.contact_messages set status = 'new' where id = p_id;
  elsif p_action = 'delete' then
    delete from public.contact_messages where id = p_id;
    perform public.admin_note('message.delete', v.email, jsonb_build_object('name', v.name, 'topic', v.topic));
  else
    raise exception 'Unknown action.' using errcode = '22023';
  end if;
end;
$$;

-- Admin: reviews. p_status '' (all), 'pending', 'approved' or 'hidden'.
create or replace function public.admin_reviews(p_status text default '', p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'total', (select count(*) from public.reviews where coalesce(p_status, '') = '' or status = p_status),
    'pending', (select count(*) from public.reviews where status = 'pending'),
    'rows', coalesce((select jsonb_agg(x order by x.updated_at desc) from (
      select r.id, r.user_id, u.email, r.name, r.occasion, r.rating, r.body, r.verified, r.status,
             r.created_at, r.updated_at, r.approved_at
      from public.reviews r left join auth.users u on u.id = r.user_id
      where coalesce(p_status, '') = '' or r.status = p_status
      order by r.updated_at desc
      limit greatest(1, least(coalesce(p_limit, 25), 500)) offset greatest(0, coalesce(p_offset, 0))
    ) x), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

-- p_action: 'approve', 'hide' or 'delete'.
create or replace function public.admin_review_action(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare v public.reviews%rowtype;
begin
  perform public.admin_guard();
  select * into v from public.reviews where id = p_id for update;
  if not found then raise exception 'That review no longer exists.' using errcode = 'P0002'; end if;
  if p_action = 'approve' then
    update public.reviews set status = 'approved', approved_at = now() where id = p_id;
  elsif p_action = 'hide' then
    update public.reviews set status = 'hidden', approved_at = null where id = p_id;
  elsif p_action = 'delete' then
    delete from public.reviews where id = p_id;
  else
    raise exception 'Unknown action.' using errcode = '22023';
  end if;
  perform public.admin_note('review.' || p_action, v.name, jsonb_build_object('review_id', p_id, 'rating', v.rating));
end;
$$;

-- Admin: what is waiting, for the badges in the admin menu.
create or replace function public.admin_inbox_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return jsonb_build_object(
    'messages', (select count(*) from public.contact_messages where status = 'new'),
    'reviews', (select count(*) from public.reviews where status = 'pending'));
end;
$$;

revoke all on function public.submit_contact(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.get_reviews(int, int) from public, anon, authenticated;
revoke all on function public.my_review() from public, anon, authenticated;
revoke all on function public.submit_review(text, text, int, text) from public, anon, authenticated;
grant execute on function public.submit_contact(text, text, text, text, text) to anon, authenticated;
grant execute on function public.get_reviews(int, int) to anon, authenticated;
grant execute on function public.my_review() to authenticated;
grant execute on function public.submit_review(text, text, int, text) to authenticated;
revoke all on function public.admin_messages(text, int, int) from public, anon;
revoke all on function public.admin_message_action(uuid, text) from public, anon;
revoke all on function public.admin_reviews(text, int, int) from public, anon;
revoke all on function public.admin_review_action(uuid, text) from public, anon;
revoke all on function public.admin_inbox_counts() from public, anon;
grant execute on function public.admin_messages(text, int, int), public.admin_message_action(uuid, text),
  public.admin_reviews(text, int, int), public.admin_review_action(uuid, text), public.admin_inbox_counts()
  to authenticated;

-- ================================================================ photos on the cards

-- Hosts' own photos, in a public bucket (guests see them through their address), one folder per
-- host named after their user id. Hosts add and remove files only in their own folder, and not
-- while on hold; admins can remove any file. Skipped where Supabase Storage is not installed.
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'Supabase Storage is not installed here: skipping the invite-media bucket.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('invite-media', 'invite-media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
  on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "invite media: hosts add to their folder" on storage.objects;
  create policy "invite media: hosts add to their folder" on storage.objects for insert to authenticated
    with check (bucket_id = 'invite-media' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_blocked()));
  drop policy if exists "invite media: hosts and admins see files" on storage.objects;
  create policy "invite media: hosts and admins see files" on storage.objects for select to authenticated
    using (bucket_id = 'invite-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
  drop policy if exists "invite media: hosts and admins remove files" on storage.objects;
  create policy "invite media: hosts and admins remove files" on storage.objects for delete to authenticated
    using (bucket_id = 'invite-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
end;
$$;

-- ================================================================ the payment gateway's keys
-- One row: the Razorpay key ID, key secret and webhook secret. The two secrets are stored only as
-- AES-256-GCM ciphertext ("v1.<iv>.<data>.<tag>"), sealed by the site server with SETTINGS_ENCRYPTION_KEY,
-- a Vercel environment variable the database never sees. The checks refuse anything that is not in that
-- form, so a plain secret cannot be stored even by mistake. Admins save and remove the keys; the site
-- server reads them with its payments key to take payments and check webhooks. Nobody else can.

create table if not exists public.payment_gateway (
  id smallint primary key default 1 check (id = 1),
  key_id text not null,
  key_secret text not null,
  webhook_secret text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.payment_gateway drop constraint if exists payment_gateway_key_id_check;
alter table public.payment_gateway add constraint payment_gateway_key_id_check
  check (key_id ~ '^rzp_(test|live)_[A-Za-z0-9]{6,40}$');
alter table public.payment_gateway drop constraint if exists payment_gateway_key_secret_check;
alter table public.payment_gateway add constraint payment_gateway_key_secret_check
  check (char_length(key_secret) <= 800 and key_secret ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$');
alter table public.payment_gateway drop constraint if exists payment_gateway_webhook_secret_check;
alter table public.payment_gateway add constraint payment_gateway_webhook_secret_check
  check (webhook_secret = '' or (char_length(webhook_secret) <= 800
    and webhook_secret ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$'));
alter table public.payment_gateway enable row level security;
revoke all on public.payment_gateway from anon, authenticated;
grant all on public.payment_gateway to service_role;

-- What Admin -> Payment gateway shows: the key ID, the sealed secrets (only the site server can open
-- them) and who saved them when. Null while nothing is saved.
create or replace function public.admin_gateway()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'key_id', g.key_id, 'key_secret', g.key_secret, 'webhook_secret', g.webhook_secret,
    'updated_at', g.updated_at, 'updated_by', (select u.email from auth.users u where u.id = g.updated_by))
  into v_out from public.payment_gateway g where g.id = 1;
  return v_out;
end;
$$;

-- Saves the keys. The secrets arrive sealed; null keeps the saved one and an empty webhook secret removes
-- it. A different key ID needs its own key secret.
create or replace function public.admin_save_gateway(p_key_id text, p_key_secret text default null, p_webhook_secret text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_key_id text := btrim(coalesce(p_key_id, ''));
  v_sealed constant text := '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$';
  v_old public.payment_gateway%rowtype;
  v_had boolean;
begin
  perform public.admin_guard();
  if v_key_id !~ '^rzp_(test|live)_[A-Za-z0-9]{6,40}$' then
    raise exception 'That is not a Razorpay key ID: it starts with rzp_test_ or rzp_live_.' using errcode = '22023';
  end if;
  if (p_key_secret is not null and (char_length(p_key_secret) > 800 or p_key_secret !~ v_sealed))
     or (p_webhook_secret is not null and p_webhook_secret <> '' and (char_length(p_webhook_secret) > 800 or p_webhook_secret !~ v_sealed)) then
    raise exception 'Secrets are saved only in encrypted form, through Admin -> Payment gateway.' using errcode = '22023';
  end if;
  select * into v_old from public.payment_gateway where id = 1 for update;
  v_had := found;
  if p_key_secret is null and (not v_had or v_old.key_id <> v_key_id) then
    raise exception 'Enter the key secret that goes with this key ID.' using errcode = '22023';
  end if;
  insert into public.payment_gateway (id, key_id, key_secret, webhook_secret, updated_at, updated_by)
  values (1, v_key_id, coalesce(p_key_secret, v_old.key_secret), coalesce(p_webhook_secret, v_old.webhook_secret, ''), now(), auth.uid())
  on conflict (id) do update set key_id = excluded.key_id, key_secret = excluded.key_secret,
    webhook_secret = excluded.webhook_secret, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  perform public.admin_note('gateway.save',
    'Razorpay ' || case when v_key_id like 'rzp_live_%' then 'live' else 'test' end || ' keys',
    jsonb_build_object('key_id', v_key_id,
      'key_secret', case when p_key_secret is null then 'kept' when v_had then 'changed' else 'added' end,
      'webhook_secret', case when p_webhook_secret is null then 'kept' when p_webhook_secret = '' then 'removed' else 'changed' end));
end;
$$;

-- Removes the saved keys. The site then uses the Vercel environment keys again, if there are any.
create or replace function public.admin_clear_gateway()
returns void language plpgsql security definer set search_path = public as $$
declare v_key_id text;
begin
  perform public.admin_guard();
  delete from public.payment_gateway where id = 1 returning key_id into v_key_id;
  if v_key_id is not null then
    perform public.admin_note('gateway.clear', 'Razorpay keys', jsonb_build_object('key_id', v_key_id));
  end if;
end;
$$;

-- The site server's copy, opened with its payments key. Null while nothing is saved.
create or replace function public.server_gateway(p_secret text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.server_key_ok(p_secret) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  return (select jsonb_build_object('key_id', g.key_id, 'key_secret', g.key_secret, 'webhook_secret', g.webhook_secret)
          from public.payment_gateway g where g.id = 1);
end;
$$;

-- Who may call these.
revoke all on function public.server_gateway(text) from public, anon, authenticated;
grant execute on function public.server_gateway(text) to anon, authenticated;

revoke all on function public.admin_gateway() from public, anon;
revoke all on function public.admin_save_gateway(text, text, text) from public, anon;
revoke all on function public.admin_clear_gateway() from public, anon;
grant execute on function public.admin_gateway(), public.admin_save_gateway(text, text, text), public.admin_clear_gateway()
  to authenticated;

-- ================================================================ The Midnight Club (supabase/migrations/2026-12-17-club.sql)

-- Flood guard for guests: one row per thing a guest sends (a reply, a save of results, a pin), kept
-- two hours.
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
