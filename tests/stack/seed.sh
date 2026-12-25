#!/bin/bash
# Two test hosts (password password123) and three published invitations. Idempotent.
D=$(cd "$(dirname "$0")" && pwd); set -a; . "$D/keys.env"; set +a
for e in owner1 owner2; do curl -s -o /dev/null -X POST http://127.0.0.1:54321/auth/v1/signup -H "apikey: $ANON_KEY" -H "content-type: application/json" -d "{\"email\":\"$e@example.com\",\"password\":\"password123\"}"; done
psql -h 127.0.0.1 -U postgres -d nm -v ON_ERROR_STOP=1 -q <<'SQL'
insert into public.invites (owner, slug, n1, n2, occ, lang, date_text, time_text, venue, msg, design, status, published_at, publish_source)
select u.id, v.slug, v.n1, v.n2, v.occ, v.lang, v.d, v.t, v.venue, v.msg, v.design, 'published', now(), 'admin'
from auth.users u, (values
  ('apptest7d7967','Aarav','Meera','wedding','en','Saturday, 14 February 2027','7:00 pm','The Leela Palace, Udaipur','With the blessings of our families, we invite you to celebrate our wedding.','Royal Portico'),
  ('v76tbmn9','अनिता','राजेश','diwali','mr','रविवार, ७ नोव्हेंबर २०२७','सायं. ६ वाजता','शिवाजी पार्क, दादर, मुंबई','दिवाळीच्या शुभ मुहूर्तावर आमच्या घरी फराळासाठी आपण नक्की यावे.','Diwali Diyas'),
  ('ivory01','Kabir','Ananya','wedding','en','Sunday, 21 March 2027','6:30 pm','Taj Falaknuma, Hyderabad','Together with our families, we request the pleasure of your company.','Ivory Edition')
) as v(slug,n1,n2,occ,lang,d,t,venue,msg,design)
where u.email = 'owner1@example.com'
on conflict (slug) do nothing;
SQL
