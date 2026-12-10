-- Nimantran: the Razorpay payment gateway, managed from Admin -> Payment gateway. Additive and safe to
-- run more than once; the same statements are part of supabase/setup.sql. Works with the site before
-- and after this release: until keys are saved here, the site keeps using the Vercel environment keys.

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

-- ================================================================ who may call what

revoke all on function public.server_gateway(text) from public, anon, authenticated;
grant execute on function public.server_gateway(text) to anon, authenticated;

revoke all on function public.admin_gateway() from public, anon;
revoke all on function public.admin_save_gateway(text, text, text) from public, anon;
revoke all on function public.admin_clear_gateway() from public, anon;
grant execute on function public.admin_gateway(), public.admin_save_gateway(text, text, text), public.admin_clear_gateway()
  to authenticated;

-- Make the API notice the changes straight away.
notify pgrst, 'reload schema';
