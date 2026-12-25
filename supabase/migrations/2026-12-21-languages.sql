-- Nimantran, invitation languages: invitations can be written in thirteen languages (lib/langs.ts) instead
-- of three. Only the check on invites.lang changes; every existing row (en, hi, mr) still passes it. Safe to
-- run more than once; the same statements are part of supabase/setup.sql. Works with the site before and
-- after this release: the older site only ever saves en, hi or mr.

alter table public.invites drop constraint if exists invites_lang_check;
alter table public.invites add constraint invites_lang_check
  check (lang in ('en','hi','mr','gu','ta','kn','te','ml','bn','pa','es','es-MX','de'));
