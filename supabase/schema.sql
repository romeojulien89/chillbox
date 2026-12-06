-- =============================================================
--  Chill Box : base de données v2 (Supabase, offre gratuite)
--  À coller une seule fois dans Supabase > SQL Editor > Run,
--  sur un projet neuf. Tout est vérifié côté serveur : un client
--  ne peut pas changer un prix, un code ou une disponibilité.
-- =============================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Réglages (mêmes clés que js/config.js). Le site les lit au démarrage :
--    pour changer un prix, modifiez cette ligne dans Table Editor > settings.
create table if not exists public.settings (
  id   int primary key default 1 check (id = 1),
  data jsonb not null
);
insert into public.settings (id, data) values (1, $json${
  "formules": [{"code":"2h","heures":2,"prix":30000,"nom":"Formule 2 heures"},{"code":"3h","heures":3,"prix":40000,"nom":"Formule 3 heures"}],
  "options": [{"code":"anniv","nom":"Pack anniversaire (déco + gâteau)","prix":15000},{"code":"snacks","nom":"Plateau snacks","prix":5000},{"code":"boissons","nom":"Pack 6 boissons fraîches","prix":6000}],
  "boxes": [{"code":"box1","nom":"Chill Box 1"}],
  "maxPersonnes": 6,
  "prolongation": {"minutes":60,"prix":15000},
  "acompte": 10000,
  "heuresCreuses": {"jours":[1,2,3,4],"de":12,"a":17,"reduction":30},
  "fidelite": {"toutesLes":5,"reduction":50},
  "parrainage": {"filleul":5000,"parrain":5000},
  "ouverture": 12, "fermeture": 24, "battementMin": 30, "blocageMin": 30, "delaiMinMin": 60, "joursOuverts": 21
}$json$::jsonb)
on conflict (id) do nothing;

create or replace function public.s() returns jsonb language sql stable security definer set search_path = public as
$$ select data from public.settings where id = 1 $$;

-- Numéro ivoirien au format international (comme js/temps.js)
create or replace function public.norm_phone(p text) returns text language plpgsql immutable as $$
declare n text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if n like '00%' then n := substr(n, 3); end if;
  if length(n) = 10 and n like '0%' then n := '225' || n; end if;
  if length(n) = 8 then n := '225' || n; end if;
  return n;
end $$;

create or replace function public.new_code(prefix text, n int default 5) returns text language plpgsql volatile as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; r text := prefix;
begin
  for i in 1..n loop r := r || substr(a, 1 + floor(random() * 32)::int, 1); end loop;
  return r;
end $$;

-- 2. Tables
create table if not exists public.customers (
  phone        text primary key,           -- format 225XXXXXXXXXX
  name         text not null default '',
  blacklisted  boolean not null default false,
  notes        text not null default '',
  parrain_code text unique,
  credit       int not null default 0 check (credit >= 0),
  created_at   timestamptz not null default now()
);

create table if not exists public.bookings (
  id                uuid primary key default gen_random_uuid(),
  ref               text unique not null,
  box               text not null default 'box1',
  name              text not null,
  phone             text not null,
  guests            int  not null check (guests between 1 and 20),
  formula           text not null,
  start_at          timestamptz not null,
  end_at            timestamptz not null,
  base_price        int not null default 0,
  discount          int not null default 0,
  discount_label    text not null default '',
  promo_code        text not null default '',
  referral_code     text not null default '',
  options           jsonb not null default '[]',
  credit_used       int not null default 0,
  gift_used         int not null default 0,
  gift_code         text not null default '',
  amount            int not null,               -- total à payer (après réductions, + prolongations et options sur place)
  deposit           int not null default 0,     -- acompte pour confirmer
  paid_amount       int not null default 0,
  extension_minutes int not null default 0,
  extension_amount  int not null default 0,
  status            text not null default 'en_attente'
                    check (status in ('en_attente','paye','en_cours','termine','annule','absent')),
  source            text not null default 'web',
  heard_from        text not null default '',
  experience        text not null default '',
  notes             text not null default '',
  confirmed_sent    boolean not null default false,
  reminder_sent     boolean not null default false,
  review_sent       boolean not null default false,
  rating            int check (rating between 1 and 5),
  review            text not null default '',
  review_public     boolean not null default false,
  cleaned_at        timestamptz,
  cleaning          jsonb not null default '[]',
  incident          text not null default '',
  referral_rewarded boolean not null default false,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);
create index if not exists bookings_start_idx on public.bookings (start_at);
create index if not exists bookings_phone_idx on public.bookings (public.norm_phone(phone));

create table if not exists public.payments (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete set null,
  ref        text not null default '',
  amount     int not null check (amount > 0),
  method     text not null check (method in ('wave','especes')),
  kind       text not null check (kind in ('acompte','solde','prolongation','option','cadeau')),
  created_by text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now()
);
create index if not exists payments_created_idx on public.payments (created_at);

create table if not exists public.promo_codes (
  code              text primary key,
  pourcent          int not null default 0 check (pourcent between 0 and 100),
  montant           int not null default 0 check (montant >= 0),
  creuses_seulement boolean not null default false,
  actif             boolean not null default true,
  max_utilisations  int,
  expire_le         date,
  note              text not null default ''
);

create table if not exists public.gift_cards (
  code         text primary key,
  montant      int not null check (montant > 0),
  solde        int not null default 0 check (solde >= 0),
  statut       text not null default 'en_attente' check (statut in ('en_attente','active')),
  acheteur     text not null default '',
  phone        text not null default '',
  beneficiaire text not null default '',
  created_at   timestamptz not null default now()
);

create table if not exists public.requests (
  id         uuid primary key default gen_random_uuid(),
  type       text not null check (type in ('attente','devis','cadeau')),
  name       text not null,
  phone      text not null,
  details    text not null default '',
  date       date,
  formula    text,
  statut     text not null default 'nouvelle' check (statut in ('nouvelle','traitee')),
  created_at timestamptz not null default now()
);

create table if not exists public.blocks (
  id         uuid primary key default gen_random_uuid(),
  box        text not null default 'box1',
  start_at   timestamptz not null,
  end_at     timestamptz not null,
  reason     text,
  created_at timestamptz not null default now()
);

-- Comptes du back-office : gérant (tout) ou staff (sans chiffres, clients, codes, avis)
create table if not exists public.staff (
  email text primary key,
  role  text not null default 'gerant' check (role in ('gerant','staff'))
);

create or replace function public.my_role() returns text language sql stable security definer set search_path = public as
$$ select role from public.staff where lower(email) = lower(auth.jwt() ->> 'email') $$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select public.my_role() is not null $$;
create or replace function public.is_gerant() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() = 'gerant', false) $$;

-- 3. Sécurité : le public ne lit aucune table, il passe par les fonctions ci-dessous
alter table public.settings    enable row level security;
alter table public.customers   enable row level security;
alter table public.bookings    enable row level security;
alter table public.payments    enable row level security;
alter table public.promo_codes enable row level security;
alter table public.gift_cards  enable row level security;
alter table public.requests    enable row level security;
alter table public.blocks      enable row level security;
alter table public.staff       enable row level security;

drop policy if exists p_settings_g on public.settings;    create policy p_settings_g on public.settings    for all    to authenticated using (public.is_gerant()) with check (public.is_gerant());
drop policy if exists p_cust_s     on public.customers;   create policy p_cust_s     on public.customers   for select to authenticated using (public.is_staff());
drop policy if exists p_cust_g     on public.customers;   create policy p_cust_g     on public.customers   for all    to authenticated using (public.is_gerant()) with check (public.is_gerant());
drop policy if exists p_book_s     on public.bookings;    create policy p_book_s     on public.bookings    for all    to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists p_pay_s      on public.payments;    create policy p_pay_s      on public.payments    for select to authenticated using (public.is_staff());
drop policy if exists p_promo_s    on public.promo_codes; create policy p_promo_s    on public.promo_codes for select to authenticated using (public.is_staff());
drop policy if exists p_promo_g    on public.promo_codes; create policy p_promo_g    on public.promo_codes for all    to authenticated using (public.is_gerant()) with check (public.is_gerant());
drop policy if exists p_gift_s     on public.gift_cards;  create policy p_gift_s     on public.gift_cards  for select to authenticated using (public.is_staff());
drop policy if exists p_req_s      on public.requests;    create policy p_req_s      on public.requests    for all    to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists p_blocks_s   on public.blocks;      create policy p_blocks_s   on public.blocks      for all    to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists p_staff_s    on public.staff;       create policy p_staff_s    on public.staff       for select to authenticated using (public.is_staff());
drop policy if exists p_staff_g    on public.staff;       create policy p_staff_g    on public.staff       for all    to authenticated using (public.is_gerant()) with check (public.is_gerant());

-- 4. Fonctions publiques
create or replace function public.public_settings() returns jsonb language sql stable security definer set search_path = public as
$$ select public.s() $$;

-- Créneaux occupés, sans donnée personnelle. Une réservation non payée bloque le créneau quelques minutes.
create or replace function public.get_busy(p_from timestamptz, p_to timestamptz, p_box text default 'box1')
returns table (start_at timestamptz, end_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.start_at, b.end_at from public.bookings b
   where b.box = p_box and b.end_at > p_from and b.start_at < p_to
     and (b.status in ('paye','en_cours','termine')
          or (b.status = 'en_attente' and b.created_at > now() - make_interval(mins => (public.s()->>'blocageMin')::int)))
  union all
  select k.start_at, k.end_at from public.blocks k
   where k.box = p_box and k.end_at > p_from and k.start_at < p_to;
$$;

create or replace function public.client_info(p_phone text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'visites',   (select count(*) from public.bookings b where public.norm_phone(b.phone) = public.norm_phone(p_phone) and b.status = 'termine'),
    'dejaVenu',  exists (select 1 from public.bookings b where public.norm_phone(b.phone) = public.norm_phone(p_phone) and b.status in ('paye','en_cours','termine')),
    'credit',    coalesce((select credit from public.customers c where c.phone = public.norm_phone(p_phone)), 0),
    'parrain_code', (select parrain_code from public.customers c where c.phone = public.norm_phone(p_phone)));
$$;

create or replace function public.in_off_peak(p_start timestamptz) returns boolean language sql stable security definer set search_path = public as $$
  select p_start is not null
     and (public.s()->'heuresCreuses'->'jours') @> to_jsonb(extract(isodow from p_start at time zone 'Africa/Abidjan')::int)
     and extract(hour from p_start at time zone 'Africa/Abidjan') + extract(minute from p_start at time zone 'Africa/Abidjan') / 60.0
         >= (public.s()->'heuresCreuses'->>'de')::numeric
     and extract(hour from p_start at time zone 'Africa/Abidjan') + extract(minute from p_start at time zone 'Africa/Abidjan') / 60.0
         <  (public.s()->'heuresCreuses'->>'a')::numeric;
$$;

-- Calcul du prix : mêmes règles que js/tarifs.js (une seule réduction, la plus forte).
create or replace function public.compute_quote(p_phone text, p_formula text, p_start timestamptz, p_options jsonb, p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  st jsonb := public.s();
  f jsonb; base int; visites int := 0; deja boolean := false; credit_dispo int := 0;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_phone text := public.norm_phone(p_phone);
  pc public.promo_codes; gc public.gift_cards; parrain public.customers;
  code_type text; code_err text; code_msg text;
  red_lib text; red_mt int := 0; red_type text; m int;
  lignes jsonb := '[]'; opt_total int := 0; o jsonb; q int; k text;
  sous int; cr int; cad int := 0; tot int; acompte int; n int;
begin
  select x into f from jsonb_array_elements(st->'formules') x where x->>'code' = p_formula;
  if f is null then raise exception 'FORMULE_INCONNUE'; end if;
  base := (f->>'prix')::int;
  if length(v_phone) >= 8 then
    select count(*) into visites from public.bookings b where public.norm_phone(b.phone) = v_phone and b.status = 'termine';
    deja := exists (select 1 from public.bookings b where public.norm_phone(b.phone) = v_phone and b.status in ('paye','en_cours','termine'));
    select coalesce(c.credit, 0) into credit_dispo from public.customers c where c.phone = v_phone;
    credit_dispo := coalesce(credit_dispo, 0);
  end if;

  -- code saisi
  if v_code <> '' then
    select * into pc from public.promo_codes where promo_codes.code = upper(trim(p_code));
    if found then
      code_type := 'promo';
      if not pc.actif or (pc.expire_le is not null and pc.expire_le < current_date)
         or (pc.max_utilisations is not null and (select count(*) from public.bookings b where b.promo_code = pc.code and b.status <> 'annule') >= pc.max_utilisations) then
        code_err := 'CODE_INACTIF'; code_msg := 'Ce code n''est plus actif ou a expiré.';
      elsif pc.creuses_seulement and not public.in_off_peak(p_start) then
        code_err := 'CODE_CREUSES'; code_msg := 'Ce code est valable seulement en heures creuses.';
      end if;
    else
      select * into gc from public.gift_cards g where g.code = upper(trim(p_code));
      if found then
        code_type := 'cadeau';
        if gc.statut <> 'active' or gc.solde <= 0 then code_err := 'CODE_INACTIF'; code_msg := 'Cette carte cadeau n''est pas active ou est épuisée.'; end if;
      else
        select * into parrain from public.customers c where c.parrain_code = upper(trim(p_code));
        if found then
          code_type := 'parrain';
          if parrain.phone = v_phone then code_err := 'CODE_PARRAIN'; code_msg := 'Vous ne pouvez pas utiliser votre propre code.';
          elsif deja then code_err := 'CODE_PARRAIN'; code_msg := 'Le code parrain est réservé à une première visite.'; end if;
        else
          code_err := 'CODE_INCONNU'; code_msg := 'Code inconnu.';
        end if;
      end if;
    end if;
  end if;

  -- réductions candidates, dans le même ordre que le site
  if public.in_off_peak(p_start) then
    m := round(base * (st->'heuresCreuses'->>'reduction')::numeric / 100);
    if m > red_mt then red_mt := m; red_lib := 'Heures creuses -' || (st->'heuresCreuses'->>'reduction') || ' %'; red_type := 'creuses'; end if;
  end if;
  n := (st->'fidelite'->>'toutesLes')::int;
  if n > 0 and visites % n = n - 1 then
    m := round(base * (st->'fidelite'->>'reduction')::numeric / 100);
    if m > red_mt then red_mt := m; red_lib := 'Fidélité : ' || (visites + 1) || 'e session -' || (st->'fidelite'->>'reduction') || ' %'; red_type := 'fidelite'; end if;
  end if;
  if code_type = 'promo' and code_err is null then
    m := least(base, case when pc.pourcent > 0 then round(base * pc.pourcent / 100.0)::int else pc.montant end);
    if m > red_mt then red_mt := m; red_lib := 'Code ' || pc.code; red_type := 'promo'; end if;
  end if;
  if code_type = 'parrain' and code_err is null then
    m := least(base, (st->'parrainage'->>'filleul')::int);
    if m > red_mt then red_mt := m; red_lib := 'Parrainage ' || parrain.parrain_code; red_type := 'parrain'; end if;
  end if;

  -- options
  for k, q in select key, value::int from jsonb_each_text(coalesce(p_options, '{}'::jsonb)) loop
    select x into o from jsonb_array_elements(st->'options') x where x->>'code' = k;
    if o is not null and q > 0 then
      lignes := lignes || jsonb_build_object('code', k, 'libelle', case when q > 1 then (o->>'nom') || ' × ' || q else o->>'nom' end, 'montant', (o->>'prix')::int * q, 'qte', q);
      opt_total := opt_total + (o->>'prix')::int * q;
    end if;
  end loop;

  sous := greatest(0, base - red_mt) + opt_total;
  cr := least(credit_dispo, sous);
  if code_type = 'cadeau' and code_err is null then cad := least(gc.solde, sous - cr); end if;
  tot := sous - cr - cad;
  acompte := case when tot <= 0 then 0 when (st->>'acompte')::int > 0 then least((st->>'acompte')::int, tot) else tot end;

  return jsonb_build_object('base', base,
    'reduction', case when red_mt > 0 then jsonb_build_object('libelle', red_lib, 'montant', red_mt, 'type', red_type) else null end,
    'optionsLignes', lignes, 'optionsTotal', opt_total, 'sousTotal', sous, 'credit', cr, 'cadeau', cad,
    'total', tot, 'acompte', acompte, 'reste', tot - acompte, 'codeRefuse', code_msg,
    '_code_type', code_type, '_code_err', code_err, '_code', case when v_code <> '' then v_code end, '_heures', (f->>'heures')::int, '_formule', f->>'code');
end $$;

create or replace function public.quote_booking(p_phone text, p_formula text, p_start timestamptz, p_options jsonb, p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select q - '_code_type' - '_code_err' - '_code' - '_heures' - '_formule' from public.compute_quote(p_phone, p_formula, p_start, p_options, p_code) q;
$$;

-- Création d'une réservation par un client
create or replace function public.create_booking(
  p_name text, p_phone text, p_guests int, p_formula text, p_start timestamptz,
  p_box text default 'box1', p_options jsonb default '{}', p_code text default '', p_experience text default '', p_source text default '')
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  st jsonb := public.s();
  q jsonb; v_end timestamptz; v_ref text; cust public.customers;
  v_phone text := public.norm_phone(p_phone);
  v_day timestamptz := date_trunc('day', p_start at time zone 'Africa/Abidjan') at time zone 'Africa/Abidjan';
  v_buffer interval := make_interval(mins => (st->>'battementMin')::int);
  v_status text;
begin
  perform pg_advisory_xact_lock(7712);  -- une réservation à la fois : jamais de double réservation

  if not exists (select 1 from jsonb_array_elements(st->'boxes') x where x->>'code' = p_box) then raise exception 'BOX_INCONNUE'; end if;
  if p_guests is null or p_guests < 1 or p_guests > (st->>'maxPersonnes')::int then raise exception 'PERSONNES_INVALIDE'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(v_phone) < 8 then raise exception 'COORDONNEES_INVALIDES'; end if;
  if extract(minute from p_start)::int % 30 <> 0 or extract(second from p_start) <> 0 then raise exception 'HEURE_INVALIDE'; end if;
  if p_start < now() + make_interval(mins => (st->>'delaiMinMin')::int) then raise exception 'TROP_TARD'; end if;
  if p_start > now() + make_interval(days => (st->>'joursOuverts')::int + 1) then raise exception 'TROP_LOIN'; end if;

  q := public.compute_quote(p_phone, p_formula, p_start, p_options, p_code);
  if q->>'_code_err' is not null then raise exception '%', q->>'_code_err'; end if;

  v_end := p_start + make_interval(hours => (q->>'_heures')::int);
  if p_start < v_day + make_interval(hours => (st->>'ouverture')::int) or v_end > v_day + make_interval(hours => (st->>'fermeture')::int) then
    raise exception 'HORS_HORAIRES';
  end if;
  if exists (select 1 from public.get_busy(p_start - interval '1 day', v_end + interval '1 day', p_box) b
              where p_start < b.end_at + v_buffer and v_end + v_buffer > b.start_at) then
    raise exception 'CRENEAU_PRIS';
  end if;

  select * into cust from public.customers where phone = v_phone;
  if found and cust.blacklisted then raise exception 'CLIENT_BLOQUE'; end if;
  if (select count(*) from public.bookings
       where public.norm_phone(phone) = v_phone and status = 'en_attente'
         and created_at > now() - make_interval(mins => (st->>'blocageMin')::int)) >= 2 then
    raise exception 'TROP_DE_RESERVATIONS';
  end if;

  -- fiche client (code parrain créé à la 1re réservation)
  insert into public.customers (phone, name, parrain_code) values (v_phone, trim(p_name), public.new_code('P-'))
  on conflict (phone) do update set name = excluded.name
  returning * into cust;
  if cust.parrain_code is null then
    update public.customers set parrain_code = public.new_code('P-') where phone = v_phone returning * into cust;
  end if;
  if (q->>'credit')::int > 0 then update public.customers set credit = credit - (q->>'credit')::int where phone = v_phone; end if;
  if (q->>'cadeau')::int > 0 then update public.gift_cards set solde = solde - (q->>'cadeau')::int where code = q->>'_code'; end if;

  loop
    v_ref := public.new_code('CB-');
    exit when not exists (select 1 from public.bookings where ref = v_ref);
  end loop;
  v_status := case when (q->>'total')::int <= 0 then 'paye' else 'en_attente' end;

  insert into public.bookings (ref, box, name, phone, guests, formula, start_at, end_at, base_price, discount, discount_label,
    promo_code, referral_code, options, credit_used, gift_used, gift_code, amount, deposit, status, source, heard_from, experience, paid_at)
  values (v_ref, p_box, trim(p_name), trim(p_phone), p_guests, q->>'_formule', p_start, v_end, (q->>'base')::int,
    coalesce((q->'reduction'->>'montant')::int, 0), coalesce(q->'reduction'->>'libelle', ''),
    case when q->>'_code_type' = 'promo' then q->>'_code' else '' end,
    case when q->>'_code_type' = 'parrain' then q->>'_code' else '' end,
    q->'optionsLignes', (q->>'credit')::int, (q->>'cadeau')::int,
    case when q->>'_code_type' = 'cadeau' then q->>'_code' else '' end,
    (q->>'total')::int, (q->>'acompte')::int, v_status, 'web', left(coalesce(p_source, ''), 60), left(coalesce(p_experience, ''), 40),
    case when v_status = 'paye' then now() end);

  return jsonb_build_object('ref', v_ref, 'start_at', p_start, 'end_at', v_end, 'total', (q->>'total')::int, 'acompte', (q->>'acompte')::int,
    'reste', (q->>'reste')::int, 'status', v_status, 'parrain_code', cust.parrain_code,
    'details', q - '_code_type' - '_code_err' - '_code' - '_heures' - '_formule');
end $$;

-- Liste d'attente, devis entreprise, commande de carte cadeau
create or replace function public.create_request(p_type text, p_name text, p_phone text, p_details text default '', p_date date default null,
  p_formula text default null, p_amount int default 0, p_recipient text default '')
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_code text; v_details text := left(coalesce(p_details, ''), 600);
begin
  if p_type not in ('attente','devis','cadeau') then raise exception 'TYPE_INVALIDE'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(public.norm_phone(p_phone)) < 8 then raise exception 'COORDONNEES_INVALIDES'; end if;
  if (select count(*) from public.requests where public.norm_phone(phone) = public.norm_phone(p_phone) and created_at > now() - interval '1 day') >= 5 then
    raise exception 'TROP_DE_DEMANDES';
  end if;
  if p_type = 'cadeau' then
    if p_amount < 5000 or p_amount > 500000 then raise exception 'MONTANT_INVALIDE'; end if;
    loop v_code := public.new_code('GC-'); exit when not exists (select 1 from public.gift_cards where code = v_code); end loop;
    insert into public.gift_cards (code, montant, acheteur, phone, beneficiaire) values (v_code, p_amount, trim(p_name), trim(p_phone), left(coalesce(p_recipient, ''), 80));
    v_details := 'Carte cadeau ' || v_code || ' de ' || p_amount || ' F pour ' || coalesce(nullif(trim(p_recipient), ''), '—');
  end if;
  insert into public.requests (type, name, phone, details, date, formula) values (p_type, trim(p_name), trim(p_phone), v_details, p_date, p_formula);
  return case when p_type = 'cadeau' then jsonb_build_object('code', v_code, 'montant', p_amount) else jsonb_build_object('ok', true) end;
end $$;

create or replace function public.public_reviews() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select split_part(trim(name), ' ', 1) as prenom, rating as note, review as texte, start_at as date
      from public.bookings where review_public and rating is not null and review <> ''
     order by start_at desc limit 6) x;
$$;

create or replace function public.submit_review(p_ref text, p_phone text, p_rating int, p_text text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'NOTE_INVALIDE'; end if;
  update public.bookings set rating = p_rating, review = left(coalesce(p_text, ''), 400)
   where ref = upper(trim(p_ref)) and status = 'termine'
     and right(public.norm_phone(phone), 4) = right(public.norm_phone(p_phone), 4);
  if not found then raise exception 'AVIS_INTROUVABLE'; end if;
end $$;

-- 5. Fonctions du back-office (staff connecté)
create or replace function public.record_payment(p_booking uuid, p_amount int, p_method text, p_kind text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare b public.bookings;
begin
  if not public.is_staff() then raise exception 'NON_AUTORISE'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'INTROUVABLE'; end if;
  insert into public.payments (booking_id, ref, amount, method, kind) values (b.id, b.ref, p_amount, p_method, p_kind);
  update public.bookings set paid_amount = paid_amount + p_amount,
         status  = case when status = 'en_attente' and paid_amount + p_amount >= deposit then 'paye' else status end,
         paid_at = case when status = 'en_attente' and paid_amount + p_amount >= deposit then now() else paid_at end
   where id = b.id returning * into b;
  return to_jsonb(b);
end $$;

create or replace function public.extend_booking(p_booking uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare st jsonb := public.s(); b public.bookings; v_new timestamptz;
  v_day timestamptz;
begin
  if not public.is_staff() then raise exception 'NON_AUTORISE'; end if;
  perform pg_advisory_xact_lock(7712);
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'INTROUVABLE'; end if;
  v_new := b.end_at + make_interval(mins => (st->'prolongation'->>'minutes')::int);
  v_day := date_trunc('day', b.start_at at time zone 'Africa/Abidjan') at time zone 'Africa/Abidjan';
  if v_new > v_day + make_interval(hours => (st->>'fermeture')::int) then raise exception 'PROLONGATION_IMPOSSIBLE'; end if;
  if exists (select 1 from public.get_busy(b.end_at - interval '1 day', v_new + interval '1 day', b.box) o
              where not (o.start_at = b.start_at and o.end_at = b.end_at)
                and o.start_at < v_new + make_interval(mins => (st->>'battementMin')::int) and o.end_at > b.end_at) then
    raise exception 'PROLONGATION_IMPOSSIBLE';
  end if;
  update public.bookings set end_at = v_new,
         extension_minutes = extension_minutes + (st->'prolongation'->>'minutes')::int,
         extension_amount  = extension_amount + (st->'prolongation'->>'prix')::int,
         amount = amount + (st->'prolongation'->>'prix')::int
   where id = b.id returning * into b;
  return to_jsonb(b);
end $$;

create or replace function public.add_option(p_booking uuid, p_option text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o jsonb; b public.bookings;
begin
  if not public.is_staff() then raise exception 'NON_AUTORISE'; end if;
  select x into o from jsonb_array_elements(public.s()->'options') x where x->>'code' = p_option;
  if o is null then raise exception 'OPTION_INCONNUE'; end if;
  update public.bookings set options = options || jsonb_build_array(jsonb_build_object('code', p_option, 'libelle', (o->>'nom') || ' (sur place)', 'montant', (o->>'prix')::int, 'qte', 1)),
         amount = amount + (o->>'prix')::int
   where id = p_booking returning * into b;
  return to_jsonb(b);
end $$;

create or replace function public.staff_add_booking(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_ref text; b public.bookings; v_phone text := public.norm_phone(p->>'phone');
begin
  if not public.is_staff() then raise exception 'NON_AUTORISE'; end if;
  loop v_ref := public.new_code('CB-'); exit when not exists (select 1 from public.bookings where ref = v_ref); end loop;
  insert into public.customers (phone, name, parrain_code) values (v_phone, trim(p->>'name'), public.new_code('P-'))
  on conflict (phone) do nothing;
  insert into public.bookings (ref, box, name, phone, guests, formula, start_at, end_at, base_price, discount, discount_label, options,
    amount, deposit, status, source, experience, notes)
  values (v_ref, coalesce(p->>'box', 'box1'), trim(p->>'name'), trim(p->>'phone'), (p->>'guests')::int, p->>'formula',
    (p->>'start_at')::timestamptz, (p->>'end_at')::timestamptz, coalesce((p->>'base_price')::int, 0), coalesce((p->>'discount')::int, 0),
    coalesce(p->>'discount_label', ''), coalesce(p->'options', '[]'), (p->>'amount')::int, coalesce((p->>'deposit')::int, 0),
    'en_attente', 'staff', coalesce(p->>'experience', ''), coalesce(p->>'notes', ''))
  returning * into b;
  return to_jsonb(b);
end $$;

create or replace function public.activate_gift_card(p_code text, p_method text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare g public.gift_cards;
begin
  if not public.is_staff() then raise exception 'NON_AUTORISE'; end if;
  update public.gift_cards set statut = 'active', solde = montant where code = p_code and statut = 'en_attente' returning * into g;
  if not found then raise exception 'CARTE_INTROUVABLE'; end if;
  insert into public.payments (ref, amount, method, kind) values (g.code, g.montant, p_method, 'cadeau');
  return to_jsonb(g);
end $$;

-- 6. Effets automatiques d'un changement de statut
create or replace function public.booking_status_effects() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- le parrain gagne son crédit quand son filleul a terminé sa 1re session
  if new.status = 'termine' and old.status <> 'termine' and new.referral_code <> '' and not new.referral_rewarded then
    update public.customers set credit = credit + (public.s()->'parrainage'->>'parrain')::int where parrain_code = new.referral_code;
    new.referral_rewarded := true;
  end if;
  -- annulation : on rend le crédit et la carte cadeau utilisés
  if new.status = 'annule' and old.status <> 'annule' then
    if new.credit_used > 0 then update public.customers set credit = credit + new.credit_used where phone = public.norm_phone(new.phone); end if;
    if new.gift_used > 0 and new.gift_code <> '' then update public.gift_cards set solde = solde + new.gift_used where code = new.gift_code; end if;
  end if;
  return new;
end $$;
drop trigger if exists booking_status_effects on public.bookings;
create trigger booking_status_effects before update of status on public.bookings
  for each row execute function public.booking_status_effects();

-- 7. Droits d'exécution
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.public_settings(), public.get_busy(timestamptz, timestamptz, text), public.client_info(text),
  public.quote_booking(text, text, timestamptz, jsonb, text),
  public.create_booking(text, text, int, text, timestamptz, text, jsonb, text, text, text),
  public.create_request(text, text, text, text, date, text, int, text),
  public.public_reviews(), public.submit_review(text, text, int, text), public.my_role(),
  public.is_staff(), public.is_gerant(), public.norm_phone(text)
  to anon, authenticated;
grant execute on function public.record_payment(uuid, int, text, text), public.extend_booking(uuid), public.add_option(uuid, text),
  public.staff_add_booking(jsonb), public.activate_gift_card(text, text) to authenticated;

-- 8. Codes promo de départ (modifiables dans le back-office)
insert into public.promo_codes (code, pourcent, montant, note) values ('BIENVENUE', 10, 0, 'Lancement') on conflict do nothing;

-- 9. Vos accès : créez les comptes dans Authentication > Users, puis :
-- insert into public.staff (email, role) values ('rocket.corp2025@gmail.com', 'gerant');
-- insert into public.staff (email, role) values ('e-mail-du-staff@exemple.com', 'staff');
