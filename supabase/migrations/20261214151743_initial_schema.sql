-- =============================================================================
-- Drive Go! : schéma initial
--   Comptes (profils, chauffeurs, documents), courses et offres, covoiturage,
--   messagerie, notifications, portefeuille, contacts d'urgence.
--
-- Principe de sécurité : RLS activé partout. Les lectures passent par des
-- politiques ; les écritures sensibles (statut chauffeur, note, solde, état
-- d'une course) ne sont PAS modifiables directement par le client et passeront
-- par des fonctions SECURITY DEFINER (phase 2 : courses, phase 3 : covoiturage).
-- =============================================================================

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('passenger', 'driver');
create type public.driver_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.document_type as enum ('license', 'registration', 'insurance', 'idCard');
create type public.document_status as enum ('missing', 'pending', 'approved', 'rejected');
create type public.ride_status as enum (
  'searching', 'offers', 'driver_assigned', 'arriving', 'in_progress', 'completed', 'cancelled'
);
create type public.offer_status as enum ('pending', 'accepted', 'declined', 'expired');
create type public.trip_status as enum ('active', 'cancelled');
create type public.booking_status as enum ('confirmed', 'cancelled');
create type public.transaction_type as enum ('ride', 'topup', 'refund', 'carpool', 'payout');
create type public.notification_type as enum ('ride', 'carpool', 'promo', 'system');

-- Mise à jour automatique de updated_at
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profils (1 ligne par compte auth.users)
-- Le numéro de téléphone reste dans auth.users : il n'est pas exposé aux autres.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 80),
  email       text,
  avatar_url  text,
  role        public.user_role not null default 'passenger',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Profil créé automatiquement à l'inscription (nom et rôle passés dans les métadonnées).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'passenger')
  );
  insert into public.wallets (user_id) values (new.id);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Chauffeurs : véhicule, validation, disponibilité et position
-- ---------------------------------------------------------------------------
create table public.driver_profiles (
  id                   uuid primary key references public.profiles (id) on delete cascade,
  status               public.driver_status not null default 'pending',
  vehicle_brand        text,
  vehicle_model        text,
  vehicle_plate        text,
  vehicle_color        text,
  vehicle_year         smallint check (vehicle_year between 1980 and 2100),
  rating               numeric(2, 1) not null default 5.0,
  trips                integer not null default 0,
  online               boolean not null default false,
  location             extensions.geography(point, 4326),
  location_updated_at  timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index driver_profiles_location_idx on public.driver_profiles using gist (location);
create index driver_profiles_online_idx on public.driver_profiles (online) where online;
create trigger driver_profiles_touch before update on public.driver_profiles
  for each row execute function public.touch_updated_at();

-- Passer au rôle chauffeur crée la fiche chauffeur, en attente de validation.
create function public.ensure_driver_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'driver' then
    insert into public.driver_profiles (id) values (new.id) on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
create trigger profiles_ensure_driver after insert or update of role on public.profiles
  for each row execute function public.ensure_driver_profile();

create table public.driver_documents (
  driver_id   uuid not null references public.driver_profiles (id) on delete cascade,
  type        public.document_type not null,
  status      public.document_status not null default 'pending',
  file_path   text,
  updated_at  timestamptz not null default now(),
  primary key (driver_id, type)
);
create trigger driver_documents_touch before update on public.driver_documents
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Courses (le passager propose un prix, les chauffeurs font des offres)
-- pickup / destination : objet Place de l'app { id, title, address, coords }
-- ---------------------------------------------------------------------------
create table public.rides (
  id                uuid primary key default gen_random_uuid(),
  passenger_id      uuid not null references public.profiles (id) on delete cascade,
  driver_id         uuid references public.driver_profiles (id) on delete set null,
  pickup            jsonb not null,
  destination       jsonb not null,
  pickup_point      extensions.geography(point, 4326) not null,
  price             numeric(10, 2) not null check (price > 0),
  status            public.ride_status not null default 'searching',
  distance_km       numeric(6, 2),
  duration_minutes  integer,
  rating            smallint check (rating between 1 and 5),
  rating_comment    text,
  cancel_reason     text,
  cancel_fee        numeric(10, 2) not null default 0,
  reported_problem  text,
  stopped_early     boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index rides_passenger_idx on public.rides (passenger_id, created_at desc);
create index rides_driver_idx on public.rides (driver_id, created_at desc);
create index rides_open_idx on public.rides using gist (pickup_point)
  where status in ('searching', 'offers');
create trigger rides_touch before update on public.rides
  for each row execute function public.touch_updated_at();

create table public.ride_offers (
  id           uuid primary key default gen_random_uuid(),
  ride_id      uuid not null references public.rides (id) on delete cascade,
  driver_id    uuid not null references public.driver_profiles (id) on delete cascade,
  price        numeric(10, 2) not null check (price > 0),
  eta_minutes  integer not null check (eta_minutes >= 0),
  distance_km  numeric(6, 2) not null,
  status       public.offer_status not null default 'pending',
  created_at   timestamptz not null default now(),
  unique (ride_id, driver_id)
);

-- ---------------------------------------------------------------------------
-- Covoiturage
-- ---------------------------------------------------------------------------
create table public.carpool_trips (
  id              uuid primary key default gen_random_uuid(),
  driver_id       uuid not null references public.profiles (id) on delete cascade,
  from_city       text not null,
  to_city         text not null,
  departure_at    timestamptz not null,
  seats_total     smallint not null check (seats_total between 1 and 8),
  price_per_seat  numeric(10, 2) not null check (price_per_seat >= 0),
  rules           text[] not null default '{}',
  status          public.trip_status not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index carpool_trips_search_idx on public.carpool_trips (from_city, to_city, departure_at)
  where status = 'active';
create trigger carpool_trips_touch before update on public.carpool_trips
  for each row execute function public.touch_updated_at();

create table public.carpool_bookings (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.carpool_trips (id) on delete cascade,
  passenger_id  uuid not null references public.profiles (id) on delete cascade,
  seats         smallint not null check (seats between 1 and 8),
  status        public.booking_status not null default 'confirmed',
  created_at    timestamptz not null default now()
);
create index carpool_bookings_trip_idx on public.carpool_bookings (trip_id) where status = 'confirmed';
create index carpool_bookings_passenger_idx on public.carpool_bookings (passenger_id);

-- ---------------------------------------------------------------------------
-- Messagerie : une conversation par course ou par trajet de covoiturage
-- ---------------------------------------------------------------------------
create table public.conversations (
  id            uuid primary key default gen_random_uuid(),
  ride_id       uuid references public.rides (id) on delete cascade,
  trip_id       uuid references public.carpool_trips (id) on delete cascade,
  passenger_id  uuid not null references public.profiles (id) on delete cascade,
  driver_id     uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  check (num_nonnulls(ride_id, trip_id) = 1),
  unique (ride_id, passenger_id),
  unique (trip_id, passenger_id)
);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null references public.profiles (id) on delete cascade,
  text             text not null check (char_length(text) between 1 and 2000),
  created_at       timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Notifications, portefeuille, contacts d'urgence
-- ---------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        public.notification_type not null,
  title       text not null,
  body        text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.wallets (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  balance   numeric(12, 2) not null default 0,
  currency  text not null default 'MAD'
);

create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        public.transaction_type not null,
  label       text not null,
  amount      numeric(12, 2) not null,
  created_at  timestamptz not null default now()
);
create index transactions_user_idx on public.transactions (user_id, created_at desc);

-- Le solde suit les transactions ; il n'est jamais écrit directement par le client.
create function public.apply_transaction() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.wallets set balance = balance + new.amount where user_id = new.user_id;
  return new;
end;
$$;
create trigger transactions_apply after insert on public.transactions
  for each row execute function public.apply_transaction();

create table public.emergency_contacts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  phone       text not null,
  created_at  timestamptz not null default now()
);

-- Le déclencheur d'inscription crée aussi le portefeuille : déclaré après la table wallets.
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.profiles           enable row level security;
alter table public.driver_profiles    enable row level security;
alter table public.driver_documents   enable row level security;
alter table public.rides              enable row level security;
alter table public.ride_offers        enable row level security;
alter table public.carpool_trips      enable row level security;
alter table public.carpool_bookings   enable row level security;
alter table public.conversations      enable row level security;
alter table public.messages           enable row level security;
alter table public.notifications      enable row level security;
alter table public.wallets            enable row level security;
alter table public.transactions       enable row level security;
alter table public.emergency_contacts enable row level security;

-- Profils : noms et avatars visibles des utilisateurs connectés (passager <-> chauffeur).
create policy "profiles: lecture connectés" on public.profiles
  for select to authenticated using (true);
create policy "profiles: modifier le sien" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Seuls ces champs sont modifiables par le client.
revoke update on public.profiles from authenticated, anon;
grant update (name, email, avatar_url, role) on public.profiles to authenticated;

-- Chauffeurs : véhicule et note visibles ; statut, note et nombre de courses protégés.
-- La position n'est lue que via nearby_drivers() et les fonctions de course.
create policy "driver_profiles: lecture connectés" on public.driver_profiles
  for select to authenticated using (true);
create policy "driver_profiles: modifier le sien" on public.driver_profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke select, update on public.driver_profiles from authenticated, anon;
grant select (id, status, vehicle_brand, vehicle_model, vehicle_plate, vehicle_color, vehicle_year,
              rating, trips, online, created_at, updated_at)
  on public.driver_profiles to authenticated;
grant update (vehicle_brand, vehicle_model, vehicle_plate, vehicle_color, vehicle_year,
              online, location, location_updated_at)
  on public.driver_profiles to authenticated;

-- Documents : le chauffeur gère les siens ; un envoi repasse toujours « en attente ».
create policy "driver_documents: lire les siens" on public.driver_documents
  for select to authenticated using (driver_id = (select auth.uid()));
create policy "driver_documents: envoyer" on public.driver_documents
  for insert to authenticated with check (driver_id = (select auth.uid()) and status = 'pending');
create policy "driver_documents: renvoyer" on public.driver_documents
  for update to authenticated
  using (driver_id = (select auth.uid()))
  with check (driver_id = (select auth.uid()) and status = 'pending');

-- Courses : le passager voit les siennes, le chauffeur celles qui lui sont attribuées.
-- Création et changements d'état : fonctions de la phase 2 (pas d'insert/update direct).
create policy "rides: passager" on public.rides
  for select to authenticated using (passenger_id = (select auth.uid()));
create policy "rides: chauffeur attribué" on public.rides
  for select to authenticated using (driver_id = (select auth.uid()));

create policy "ride_offers: chauffeur" on public.ride_offers
  for select to authenticated using (driver_id = (select auth.uid()));
create policy "ride_offers: passager de la course" on public.ride_offers
  for select to authenticated using (
    exists (select 1 from public.rides r where r.id = ride_id and r.passenger_id = (select auth.uid()))
  );

-- Covoiturage : trajets actifs visibles ; le chauffeur gère les siens.
create policy "carpool_trips: lecture" on public.carpool_trips
  for select to authenticated using (status = 'active' or driver_id = (select auth.uid()));
create policy "carpool_trips: publier" on public.carpool_trips
  for insert to authenticated with check (driver_id = (select auth.uid()) and status = 'active');
create policy "carpool_trips: modifier les siens" on public.carpool_trips
  for update to authenticated
  using (driver_id = (select auth.uid()))
  with check (driver_id = (select auth.uid()));

-- Réservations : visibles du passager et du chauffeur du trajet ; réservation via fonction (places).
create policy "carpool_bookings: passager" on public.carpool_bookings
  for select to authenticated using (passenger_id = (select auth.uid()));
create policy "carpool_bookings: chauffeur du trajet" on public.carpool_bookings
  for select to authenticated using (
    exists (select 1 from public.carpool_trips t where t.id = trip_id and t.driver_id = (select auth.uid()))
  );

-- Messagerie : réservée aux deux participants.
create policy "conversations: participants" on public.conversations
  for select to authenticated
  using ((select auth.uid()) in (passenger_id, driver_id));
create policy "messages: lire" on public.messages
  for select to authenticated using (
    exists (select 1 from public.conversations c
            where c.id = conversation_id and (select auth.uid()) in (c.passenger_id, c.driver_id))
  );
create policy "messages: écrire" on public.messages
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and exists (select 1 from public.conversations c
                where c.id = conversation_id and (select auth.uid()) in (c.passenger_id, c.driver_id))
  );

-- Notifications : les siennes ; seul « lu » est modifiable.
create policy "notifications: les siennes" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: marquer lue" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.notifications from authenticated, anon;
grant update (read) on public.notifications to authenticated;

-- Portefeuille : lecture seule pour le client (crédits uniquement côté serveur).
create policy "wallets: le sien" on public.wallets
  for select to authenticated using (user_id = (select auth.uid()));
create policy "transactions: les siennes" on public.transactions
  for select to authenticated using (user_id = (select auth.uid()));

-- Contacts d'urgence : gestion complète des siens.
create policy "emergency_contacts: les siens" on public.emergency_contacts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- =============================================================================
-- Fonctions
-- =============================================================================

-- Chauffeurs validés, en ligne, avec une position de moins de 2 minutes, dans un rayon donné.
create function public.nearby_drivers(lat double precision, lng double precision, radius_km double precision default 5)
returns table (
  id uuid, name text, avatar_url text, rating numeric, trips integer,
  vehicle_brand text, vehicle_model text, vehicle_color text,
  latitude double precision, longitude double precision, distance_km double precision
)
language sql stable security definer set search_path = '' as $$
  select d.id, p.name, p.avatar_url, d.rating, d.trips,
         d.vehicle_brand, d.vehicle_model, d.vehicle_color,
         extensions.st_y(d.location::extensions.geometry),
         extensions.st_x(d.location::extensions.geometry),
         extensions.st_distance(d.location, extensions.st_point(lng, lat, 4326)::extensions.geography) / 1000
  from public.driver_profiles d
  join public.profiles p on p.id = d.id
  where d.status = 'approved'
    and d.online
    and d.location_updated_at > now() - interval '2 minutes'
    and extensions.st_dwithin(d.location, extensions.st_point(lng, lat, 4326)::extensions.geography,
                              least(radius_km, 50) * 1000)
  order by 11
  limit 30;
$$;
revoke execute on function public.nearby_drivers from anon, public;
grant execute on function public.nearby_drivers to authenticated;

-- Position du chauffeur (appelée par l'app toutes les quelques secondes en ligne).
create function public.update_driver_location(lat double precision, lng double precision)
returns void
language sql security definer set search_path = '' as $$
  update public.driver_profiles
  set location = extensions.st_point(lng, lat, 4326)::extensions.geography,
      location_updated_at = now()
  where id = (select auth.uid());
$$;
revoke execute on function public.update_driver_location from anon, public;
grant execute on function public.update_driver_location to authenticated;

-- Fonctions internes (déclencheurs) : jamais appelables via l'API.
revoke execute on function public.handle_new_user from anon, authenticated, public;
revoke execute on function public.ensure_driver_profile from anon, authenticated, public;
revoke execute on function public.apply_transaction from anon, authenticated, public;
