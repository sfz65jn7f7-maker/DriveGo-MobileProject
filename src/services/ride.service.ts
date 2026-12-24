import { config } from '@/constants/config';
import { delay } from '@/services/mocks/delay';
import { MOCK_OFFERS, MOCK_RIDES } from '@/services/mocks/rides';
import { supabase } from '@/services/supabase';
import type { DriverOffer, DriverSummary, Place, Ride } from '@/types';
import { estimateMinutes, roadDistanceKm } from '@/utils/geo';

type RideService = {
  createRide(input: { pickup: Place; destination: Place; price: number }): Promise<Ride>;
  getOffers(rideId: string): Promise<DriverOffer[]>;
  acceptOffer(rideId: string, offer: DriverOffer): Promise<Ride>;
  /** Étapes du trajet simulé côté passager (arrivée du chauffeur, fin de course). */
  setStatus(rideId: string, status: Ride['status']): Promise<void>;
  /** `reason` : clé du motif choisi ; `fee` : frais d'annulation tardive (débités du portefeuille). */
  cancelRide(rideId: string, reason?: string, fee?: number): Promise<void>;
  /** Signalement d'un problème pendant la course. */
  reportProblem(rideId: string, reason: string): Promise<void>;
  /** Arrêt de la course avant la destination (à la demande du passager). */
  stopEarly(rideId: string, reason: string | null): Promise<void>;
  rateRide(rideId: string, rating: number, comment?: string): Promise<void>;
  getHistory(): Promise<Ride[]>;
  /** null (et non undefined) : TanStack Query refuse les données undefined. */
  getRide(id: string): Promise<Ride | null>;
};

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

/** Chauffeur tel que renvoyé par l'imbrication PostgREST driver_profiles -> profiles. */
type DriverRow = {
  id: string;
  rating: number;
  trips: number;
  vehicle_brand: string | null;
  vehicle_model: string | null;
  vehicle_plate: string | null;
  vehicle_color: string | null;
  vehicle_year: number | null;
  profile: { name: string; avatar_url: string | null } | null;
};

type RideRow = {
  id: string;
  pickup: Place;
  destination: Place;
  price: number;
  status: Ride['status'];
  created_at: string;
  distance_km: number | null;
  duration_minutes: number | null;
  rating: number | null;
  cancel_reason: string | null;
  cancel_fee: number;
  reported_problem: string | null;
  stopped_early: boolean;
  driver: DriverRow | null;
};

type OfferRow = { id: string; price: number; eta_minutes: number; distance_km: number; driver: DriverRow };

// Colonnes explicites : la position du chauffeur (et pickup_point) ne sont pas lisibles par le client.
const DRIVER_COLUMNS =
  'id, rating, trips, vehicle_brand, vehicle_model, vehicle_plate, vehicle_color, vehicle_year, profile:profiles(name, avatar_url)';
const RIDE_COLUMNS = `id, pickup, destination, price, status, created_at, distance_km, duration_minutes, rating,
  cancel_reason, cancel_fee, reported_problem, stopped_early, driver:driver_profiles(${DRIVER_COLUMNS})`;
const OFFER_COLUMNS = `id, price, eta_minutes, distance_km, driver:driver_profiles!inner(${DRIVER_COLUMNS})`;

/** Les montants numeric arrivent parfois en chaîne : on force des nombres. */
const num = (v: number | string | null | undefined) => (v == null ? undefined : Number(v));

const toDriver = (d: DriverRow): DriverSummary => ({
  id: d.id,
  name: d.profile?.name ?? '',
  rating: Number(d.rating),
  trips: d.trips,
  avatarUrl: d.profile?.avatar_url ?? undefined,
  vehicle: {
    brand: d.vehicle_brand ?? '',
    model: d.vehicle_model ?? '',
    plate: d.vehicle_plate ?? '',
    color: d.vehicle_color ?? '',
    year: d.vehicle_year ?? 0,
  },
});

const toRide = (r: RideRow): Ride => {
  const driver = r.driver ? toDriver(r.driver) : undefined;
  return {
    id: r.id,
    pickup: r.pickup,
    destination: r.destination,
    price: Number(r.price),
    status: r.status,
    createdAt: r.created_at,
    driver,
    driverName: driver?.name,
    distanceKm: num(r.distance_km),
    durationMinutes: r.duration_minutes ?? undefined,
    rating: r.rating ?? undefined,
    cancelReason: r.cancel_reason ?? undefined,
    cancelFee: Number(r.cancel_fee) || undefined,
    reportedProblem: r.reported_problem ?? undefined,
    stoppedEarly: r.stopped_early || undefined,
  };
};

/** Identifiant de course de l'ancien mode simulé (« r_… ») : n'existe pas dans la base. */
const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/**
 * En développement, l'app chauffeur n'étant pas encore branchée, des fonctions locales
 * (supabase/seed.sql, absentes en production) jouent le rôle des chauffeurs.
 */
const simulateDrivers = __DEV__;

async function fetchRide(id: string): Promise<Ride | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase.from('rides').select(RIDE_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? toRide(data as unknown as RideRow) : null;
}

async function call(fn: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as unknown;
}

const supabaseRideService: RideService = {
  async createRide({ pickup, destination, price }) {
    const id = (await call('create_ride', { pickup, destination, price })) as string;
    if (simulateDrivers) {
      // Les chauffeurs simulés répondent après un court délai, comme de vrais chauffeurs.
      setTimeout(() => void supabase.rpc('dev_simulate_offers', { ride_id: id }), 2500);
    }
    const ride = await fetchRide(id);
    if (!ride) throw new Error('Ride not found');
    return ride;
  },

  async getOffers(rideId) {
    if (!isUuid(rideId)) return [];
    const { data, error } = await supabase
      .from('ride_offers')
      .select(OFFER_COLUMNS)
      .eq('ride_id', rideId)
      .eq('status', 'pending')
      .order('created_at');
    if (error) throw error;
    return (data as unknown as OfferRow[]).map((o) => ({
      id: o.id,
      price: Number(o.price),
      etaMinutes: o.eta_minutes,
      distanceKm: Number(o.distance_km),
      driver: toDriver(o.driver),
    }));
  },

  async acceptOffer(rideId, offer) {
    await call('accept_offer', { offer_id: offer.id });
    const ride = await fetchRide(rideId);
    if (!ride) throw new Error('Ride not found');
    return ride;
  },

  async setStatus(rideId, status) {
    // En production, ce sont les étapes du chauffeur (advance_ride, depuis l'app chauffeur).
    if (!simulateDrivers || !isUuid(rideId)) return;
    await call('dev_advance_ride', { ride_id: rideId, status });
  },

  async cancelRide(rideId, reason) {
    // Les frais éventuels sont décidés par le serveur (chauffeur déjà arrivé), pas par l'app.
    if (!isUuid(rideId)) return;
    await call('cancel_ride', { ride_id: rideId, reason: reason ?? null });
  },

  async reportProblem(rideId, reason) {
    await call('report_ride_problem', { ride_id: rideId, reason });
  },

  async stopEarly(rideId, reason) {
    await call('stop_ride_early', { ride_id: rideId, reason });
  },

  async rateRide(rideId, rating, comment) {
    await call('rate_ride', { ride_id: rideId, rating, comment: comment ?? null });
  },

  async getHistory() {
    const { data, error } = await supabase
      .from('rides')
      .select(RIDE_COLUMNS)
      .in('status', ['completed', 'cancelled'])
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data as unknown as RideRow[]).map(toRide);
  },

  getRide: fetchRide,
};

// ---------------------------------------------------------------------------
// Mock (EXPO_PUBLIC_USE_MOCKS=true) : historique en mémoire
// ---------------------------------------------------------------------------

let rides: Ride[] = [...MOCK_RIDES];

const update = (id: string, patch: Partial<Ride>): Ride | undefined => {
  rides = rides.map((r) => (r.id === id ? { ...r, ...patch } : r));
  return rides.find((r) => r.id === id);
};

const mockRideService: RideService = {
  async createRide(input) {
    await delay(400);
    const distanceKm = roadDistanceKm(input.pickup.coords, input.destination.coords);
    const ride: Ride = {
      id: `r_${Date.now()}`,
      ...input,
      status: 'searching',
      createdAt: new Date().toISOString(),
      distanceKm,
      durationMinutes: estimateMinutes(distanceKm),
    };
    rides = [ride, ...rides];
    return ride;
  },

  /** Les chauffeurs répondent autour du prix proposé par le passager. */
  async getOffers(rideId) {
    await delay(1500);
    const base = rides.find((r) => r.id === rideId)?.price;
    if (!base) return MOCK_OFFERS;
    const factors = [1, 1.1, 0.95];
    return MOCK_OFFERS.map((o, i) => ({ ...o, price: Math.round((base * factors[i]) / 5) * 5 || base }));
  },

  async acceptOffer(rideId, offer) {
    await delay(500);
    const ride = update(rideId, {
      status: 'driver_assigned',
      price: offer.price,
      driver: offer.driver,
      driverName: offer.driver.name,
    });
    if (!ride) throw new Error('Ride not found');
    return ride;
  },

  async setStatus(rideId, status) {
    update(rideId, { status });
  },

  async cancelRide(rideId, reason, fee = 0) {
    await delay(300);
    update(rideId, { status: 'cancelled', cancelReason: reason, cancelFee: fee || undefined });
  },

  async reportProblem(rideId, reason) {
    await delay(400);
    update(rideId, { reportedProblem: reason });
  },

  async stopEarly(rideId, reason) {
    await delay(400);
    update(rideId, { status: 'completed', stoppedEarly: true, reportedProblem: reason ?? undefined });
  },

  async rateRide(rideId, rating) {
    await delay(400);
    update(rideId, { rating });
  },

  async getHistory() {
    await delay();
    return rides.filter((r) => r.status === 'completed' || r.status === 'cancelled');
  },

  async getRide(id) {
    await delay(300);
    return rides.find((r) => r.id === id) ?? null;
  },
};

export const rideService: RideService = config.useMocks ? mockRideService : supabaseRideService;
