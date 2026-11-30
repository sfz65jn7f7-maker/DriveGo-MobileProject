/**
 * Durées simulées (accélérées pour la démo). À remplacer par les positions temps réel du backend.
 */
export const APPROACH_MS = 20_000; // chauffeur → point de départ
export const RIDE_MS = 30_000; // départ → destination
export const DRIVER_TO_PICKUP_MS = 15_000; // côté chauffeur
export const DRIVER_TRIP_MS = 25_000;

/** Progression 0 → 1 d'une étape commencée à `startedAt`. */
export const progressOf = (startedAt: number | null, durationMs: number, now = Date.now()) =>
  startedAt ? Math.min(1, Math.max(0, (now - startedAt) / durationMs)) : 0;
