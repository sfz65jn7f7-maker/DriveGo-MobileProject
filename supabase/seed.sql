-- =============================================================================
-- Comptes de démonstration (LOCAL uniquement : appliqué par `supabase start` / `supabase db reset`).
-- Mot de passe commun : drivego123 ; ce sont les boutons « connexion rapide » de l'écran de connexion.
--   0600000000  Passager
--   0611111111  Chauffeur validé (en ligne, à Casablanca)
--   0622222222  Chauffeur en attente de validation
--   0633333333, 0644444444  Chauffeurs validés supplémentaires (offres simulées)
-- =============================================================================
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-0000-0000-000000000001'::uuid, '212600000000', 'Yasmine Alaoui', 'passenger'),
      ('00000000-0000-0000-0000-000000000002'::uuid, '212611111111', 'Karim Benali',   'driver'),
      ('00000000-0000-0000-0000-000000000003'::uuid, '212622222222', 'Omar Tazi',      'driver'),
      ('00000000-0000-0000-0000-000000000004'::uuid, '212633333333', 'Hamza Rami',     'driver'),
      ('00000000-0000-0000-0000-000000000005'::uuid, '212644444444', 'Soufiane Mrani', 'driver')
    ) as t(id, phone, name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, phone, encrypted_password, phone_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      phone_change, phone_change_token, email_change_token_current, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.phone,
      extensions.crypt('drivego123', extensions.gen_salt('bf')), now(),
      '{"provider":"phone","providers":["phone"]}', jsonb_build_object('name', u.name, 'role', u.role),
      now(), now(), '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, 'phone',
            jsonb_build_object('sub', u.id::text, 'phone', u.phone, 'phone_verified', true),
            now(), now(), now());
  end loop;
end $$;

-- Chauffeur validé, véhicule renseigné, en ligne à Casablanca.
update public.driver_profiles set
  status = 'approved',
  vehicle_brand = 'Dacia', vehicle_model = 'Logan', vehicle_plate = '12345-A-6',
  vehicle_color = 'Blanc', vehicle_year = 2021,
  rating = 4.8, trips = 312,
  online = true,
  location = extensions.st_point(-7.5898, 33.5731, 4326)::extensions.geography,
  location_updated_at = now()
where id = '00000000-0000-0000-0000-000000000002';

update public.driver_profiles set
  status = 'approved',
  vehicle_brand = 'Hyundai', vehicle_model = 'i10', vehicle_plate = '67890-B-1',
  vehicle_color = 'Gris', vehicle_year = 2022, rating = 4.7, trips = 304, online = true,
  location = extensions.st_point(-7.6200, 33.5880, 4326)::extensions.geography, location_updated_at = now()
where id = '00000000-0000-0000-0000-000000000004';

update public.driver_profiles set
  status = 'approved',
  vehicle_brand = 'Renault', vehicle_model = 'Clio', vehicle_plate = '24680-C-2',
  vehicle_color = 'Noir', vehicle_year = 2019, rating = 4.8, trips = 1290, online = true,
  location = extensions.st_point(-7.6550, 33.5800, 4326)::extensions.geography, location_updated_at = now()
where id = '00000000-0000-0000-0000-000000000005';

-- Crédit de bienvenue pour le passager (le solde suit les transactions).
insert into public.transactions (user_id, type, label, amount)
values ('00000000-0000-0000-0000-000000000001', 'topup', 'Crédit de bienvenue', 100);

-- =============================================================================
-- Simulation des chauffeurs (LOCAL uniquement : ces fonctions n'existent pas en production).
-- Tant que l'app chauffeur n'est pas branchée, l'app passager les appelle en développement
-- pour recevoir des offres et faire avancer la course.
-- =============================================================================

-- Les chauffeurs validés répondent autour du prix proposé (même règle que l'ancien mock).
create function public.dev_simulate_offers(ride_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  d record;
  i integer := 0;
  factors numeric[] := array[1, 1.1, 0.95];
  km numeric;
begin
  select id, price, pickup_point into r from public.rides
  where id = ride_id and passenger_id = (select auth.uid()) and status in ('searching', 'offers');
  if not found then return; end if;
  for d in
    select id, location from public.driver_profiles
    where status = 'approved' and location is not null and id <> (select auth.uid())
    order by extensions.st_distance(location, r.pickup_point)
    limit 3
  loop
    i := i + 1;
    -- Position de démo : le chauffeur est placé à 0,5–3 km du point de départ.
    km := round((0.5 + random() * 2.5)::numeric, 2);
    insert into public.ride_offers (ride_id, driver_id, price, eta_minutes, distance_km)
    values (r.id, d.id, greatest(5, round(r.price * factors[i] / 5) * 5),
            greatest(1, ceil(km * 1.3 / 25 * 60)::integer), km)
    on conflict on constraint ride_offers_ride_id_driver_id_key do nothing;
  end loop;
  update public.rides set status = 'offers' where id = r.id and status = 'searching';
end;
$$;

-- Fait avancer la course du passager (l'app simule le trajet du chauffeur).
create function public.dev_advance_ride(ride_id uuid, status public.ride_status)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  driver uuid;
begin
  if dev_advance_ride.status not in ('arriving', 'in_progress', 'completed') then return; end if;
  update public.rides r set status = dev_advance_ride.status
  where r.id = ride_id and r.passenger_id = (select auth.uid())
    and r.status in ('driver_assigned', 'arriving', 'in_progress')
    and array_position(enum_range(null::public.ride_status), r.status)
        < array_position(enum_range(null::public.ride_status), dev_advance_ride.status)
  returning r.driver_id into driver;
  if found and dev_advance_ride.status = 'completed' then
    update public.driver_profiles set trips = trips + 1 where id = driver;
  end if;
end;
$$;

revoke execute on function public.dev_simulate_offers, public.dev_advance_ride from anon, public;
grant execute on function public.dev_simulate_offers, public.dev_advance_ride to authenticated;
