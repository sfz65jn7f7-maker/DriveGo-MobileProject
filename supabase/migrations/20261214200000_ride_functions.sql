-- =============================================================================
-- Drive Go! : phase 2, cycle de vie d'une course.
--   Le client ne modifie jamais rides / ride_offers directement : toutes les
--   transitions passent par ces fonctions, qui vérifient qui appelle et l'état
--   de départ de la course.
--
--   passager : create_ride, accept_offer, cancel_ride, stop_ride_early, rate_ride
--   chauffeur : make_offer, advance_ride
--   les deux  : report_ride_problem
-- =============================================================================

-- Frais d'annulation quand le chauffeur est déjà au point de prise en charge (MAD).
create function public.late_cancel_fee() returns numeric
language sql immutable as $$ select 10::numeric $$;

-- Lit les coordonnées d'un objet Place de l'app : { coords: { latitude, longitude } }.
create function public.place_point(place jsonb) returns extensions.geography
language plpgsql immutable set search_path = '' as $$
declare
  lat double precision := (place -> 'coords' ->> 'latitude')::double precision;
  lng double precision := (place -> 'coords' ->> 'longitude')::double precision;
begin
  if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180 then
    raise exception 'invalid place' using errcode = '22023';
  end if;
  return extensions.st_point(lng, lat, 4326)::extensions.geography;
end;
$$;

-- ---------------------------------------------------------------------------
-- Passager
-- ---------------------------------------------------------------------------

-- Nouvelle demande. Distance (route ≈ 1,3 × vol d'oiseau) et durée calculées ici,
-- avec les mêmes règles que l'app (utils/geo.ts).
create function public.create_ride(pickup jsonb, destination jsonb, price numeric)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  from_point extensions.geography := public.place_point(pickup);
  to_point extensions.geography := public.place_point(destination);
  km numeric;
  ride_id uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if price is null or price <= 0 or price > 10000 then
    raise exception 'invalid price' using errcode = '22023';
  end if;
  -- Une seule demande ouverte à la fois : les anciennes recherches sont abandonnées.
  update public.rides set status = 'cancelled', cancel_reason = 'reasons.passenger.changedMind'
  where passenger_id = uid and status in ('searching', 'offers');

  km := round((extensions.st_distance(from_point, to_point) / 1000 * 1.3)::numeric, 2);
  insert into public.rides (passenger_id, pickup, destination, pickup_point, price, distance_km, duration_minutes)
  values (uid, pickup, destination, from_point, round(price, 2), km, greatest(3, round(km / 25 * 60)::integer))
  returning id into ride_id;
  return ride_id;
end;
$$;

create function public.accept_offer(offer_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  o record;
begin
  select ro.id, ro.ride_id, ro.driver_id, ro.price into o
  from public.ride_offers ro
  join public.rides r on r.id = ro.ride_id
  where ro.id = offer_id
    and ro.status = 'pending'
    and r.passenger_id = uid
    and r.status in ('searching', 'offers')
  for update of r;
  if not found then raise exception 'offer unavailable' using errcode = 'P0002'; end if;

  update public.rides
  set driver_id = o.driver_id, price = o.price, status = 'driver_assigned'
  where id = o.ride_id;
  update public.ride_offers
  set status = case when id = o.id then 'accepted'::public.offer_status else 'declined'::public.offer_status end
  where ride_id = o.ride_id and status = 'pending';
end;
$$;

-- Frais d'annulation décidés ici (jamais par le client) : dus si le chauffeur est arrivé.
-- Renvoie le montant prélevé.
create function public.cancel_ride(ride_id uuid, reason text default null)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  r record;
  fee numeric := 0;
begin
  select id, status into r from public.rides
  where id = ride_id and passenger_id = uid
  for update;
  if not found then raise exception 'ride not found' using errcode = 'P0002'; end if;
  if r.status in ('completed', 'cancelled') then return 0; end if;
  if r.status = 'in_progress' then
    raise exception 'ride in progress' using errcode = '55000';
  end if;

  if r.status = 'arriving' then fee := public.late_cancel_fee(); end if;
  update public.rides
  set status = 'cancelled', cancel_reason = left(reason, 200), cancel_fee = fee
  where id = r.id;
  update public.ride_offers set status = 'expired' where ride_offers.ride_id = r.id and status = 'pending';
  if fee > 0 then
    insert into public.transactions (user_id, type, label, amount)
    values (uid, 'ride', 'Frais d''annulation', -fee);
  end if;
  return fee;
end;
$$;

-- Arrêt avant la destination, à la demande du passager.
create function public.stop_ride_early(ride_id uuid, reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  driver uuid;
begin
  update public.rides
  set status = 'completed', stopped_early = true, reported_problem = coalesce(left(reason, 200), reported_problem)
  where id = ride_id and passenger_id = (select auth.uid()) and status in ('arriving', 'in_progress')
  returning driver_id into driver;
  if not found then raise exception 'ride not stoppable' using errcode = '55000'; end if;
  update public.driver_profiles set trips = trips + 1 where id = driver;
end;
$$;

-- Note donnée une seule fois ; la note du chauffeur est la moyenne de ses courses notées.
create function public.rate_ride(ride_id uuid, rating smallint, comment text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  driver uuid;
begin
  if rating not between 1 and 5 then raise exception 'invalid rating' using errcode = '22023'; end if;
  update public.rides
  set rating = rate_ride.rating, rating_comment = left(comment, 500)
  where id = ride_id and passenger_id = (select auth.uid()) and status = 'completed' and rides.rating is null
  returning driver_id into driver;
  if not found then raise exception 'ride not ratable' using errcode = '55000'; end if;
  update public.driver_profiles d
  set rating = (select round(avg(r.rating), 1) from public.rides r where r.driver_id = driver and r.rating is not null)
  where d.id = driver;
end;
$$;

-- ---------------------------------------------------------------------------
-- Chauffeur
-- ---------------------------------------------------------------------------

-- Offre (ou contre-offre) sur une demande ouverte. ETA estimée depuis la position du chauffeur.
create function public.make_offer(ride_id uuid, price numeric)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  d record;
  r record;
  km numeric;
  offer_id uuid;
begin
  select id, location into d from public.driver_profiles
  where id = uid and status = 'approved' and online and location is not null;
  if not found then raise exception 'driver not available' using errcode = '42501'; end if;
  if price is null or price <= 0 or price > 10000 then
    raise exception 'invalid price' using errcode = '22023';
  end if;

  select id, pickup_point into r from public.rides
  where id = ride_id and status in ('searching', 'offers')
  for update;
  if not found then raise exception 'ride unavailable' using errcode = 'P0002'; end if;

  km := round((extensions.st_distance(d.location, r.pickup_point) / 1000)::numeric, 2);
  insert into public.ride_offers (ride_id, driver_id, price, eta_minutes, distance_km)
  values (r.id, uid, round(price, 2), greatest(1, ceil(km * 1.3 / 25 * 60)::integer), km)
  on conflict on constraint ride_offers_ride_id_driver_id_key
  do update set price = excluded.price, eta_minutes = excluded.eta_minutes,
                distance_km = excluded.distance_km, status = 'pending', created_at = now()
  returning id into offer_id;
  update public.rides set status = 'offers' where id = r.id and status = 'searching';
  return offer_id;
end;
$$;

-- Étapes du chauffeur attribué, dans l'ordre : arrivé -> en course -> terminée.
create function public.advance_ride(ride_id uuid, status public.ride_status)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  current_status public.ride_status;
begin
  select r.status into current_status from public.rides r
  where r.id = ride_id and r.driver_id = uid
  for update;
  if not found then raise exception 'ride not found' using errcode = 'P0002'; end if;
  if not (
    (current_status = 'driver_assigned' and advance_ride.status = 'arriving')
    or (current_status = 'arriving' and advance_ride.status = 'in_progress')
    or (current_status = 'in_progress' and advance_ride.status = 'completed')
  ) then
    raise exception 'invalid transition % -> %', current_status, advance_ride.status using errcode = '55000';
  end if;
  update public.rides r set status = advance_ride.status where r.id = ride_id;
  if advance_ride.status = 'completed' then
    update public.driver_profiles set trips = trips + 1 where id = uid;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Les deux
-- ---------------------------------------------------------------------------
create function public.report_ride_problem(ride_id uuid, reason text)
returns void
language sql security definer set search_path = '' as $$
  update public.rides
  set reported_problem = left(reason, 200)
  where id = ride_id
    and (select auth.uid()) in (passenger_id, driver_id)
    and status in ('driver_assigned', 'arriving', 'in_progress');
$$;

-- ---------------------------------------------------------------------------
-- Droits : uniquement les utilisateurs connectés
-- ---------------------------------------------------------------------------
revoke execute on function public.late_cancel_fee, public.place_point from anon, public;
revoke execute on function
  public.create_ride, public.accept_offer, public.cancel_ride, public.stop_ride_early, public.rate_ride,
  public.make_offer, public.advance_ride, public.report_ride_problem
from anon, public;
grant execute on function
  public.create_ride, public.accept_offer, public.cancel_ride, public.stop_ride_early, public.rate_ride,
  public.make_offer, public.advance_ride, public.report_ride_problem
to authenticated;
