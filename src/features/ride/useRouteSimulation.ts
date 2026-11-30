import { useEffect, useState } from 'react';
import type { Coords } from '@/types';
import { interpolate } from '@/utils/geo';
import { progressOf } from './simulation';

/**
 * Véhicule simulé de `from` vers `to`, sur une étape commencée à `startedAt` (ms).
 * Basé sur l'horodatage : quitter l'écran puis revenir reprend au bon endroit.
 * À remplacer par la position temps réel envoyée par le backend (WebSocket).
 */
export function useRouteSimulation(
  from: Coords | null | undefined,
  to: Coords | null | undefined,
  durationMs: number,
  startedAt: number | null,
) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t - startedAt >= durationMs) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [startedAt, durationMs]);

  const progress = progressOf(startedAt, durationMs, now);
  const position = from && to ? interpolate(from, to, progress) : null;
  return { position, progress, done: progress >= 1 };
}
