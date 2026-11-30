import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Platform } from 'react-native';
import type MapView from 'react-native-maps';
import type { useLocation } from './useLocation';
import type { Coords } from '@/types';

type LocationApi = Pick<ReturnType<typeof useLocation>, 'status' | 'request' | 'refresh' | 'openSettings'>;

const ZOOM = { latitudeDelta: 0.01, longitudeDelta: 0.01 };

/**
 * Carte qui suit l'utilisateur (comme Uber / Google Maps) :
 * - elle suit la position tant que l'utilisateur ne la déplace pas lui-même ;
 * - dès qu'il la fait glisser, le suivi s'arrête ;
 * - le bouton « recentrer » relit la position ACTUELLE et réactive le suivi.
 * Web : la carte (iframe) n'est recentrée qu'à la demande, pour éviter de la recharger en boucle.
 */
export function useRecenterMap(mapRef: RefObject<MapView | null>, position: Coords | null, location: LocationApi) {
  const { status, request, refresh, openSettings } = location;
  const [following, setFollowing] = useState(true);
  const centered = useRef(false);

  const zoomTo = useCallback((c: Coords) => mapRef.current?.animateToRegion({ ...c, ...ZOOM }, 400), [mapRef]);

  // Suivi : premier centrage avec zoom, puis déplacement doux en gardant le zoom choisi
  useEffect(() => {
    if (!position || !following) return;
    if (!centered.current) {
      centered.current = true;
      zoomTo(position);
      return;
    }
    if (Platform.OS !== 'web') mapRef.current?.animateCamera({ center: position }, { duration: 600 });
  }, [mapRef, position, following, zoomTo]);

  const recenter = useCallback(async () => {
    setFollowing(true);
    if (status === 'blocked' || status === 'servicesDisabled') {
      if (position) zoomTo(position);
      else void openSettings();
      return;
    }
    if (status !== 'granted' && (await request()) !== 'granted') return;
    // Lecture fraîche : jamais la position du début de session
    const fresh = (await refresh()) ?? position;
    if (fresh) zoomTo(fresh);
  }, [status, position, request, refresh, openSettings, zoomTo]);

  /** À brancher sur `onPanDrag` de la carte : l'utilisateur explore, on arrête de le suivre. */
  const stopFollowing = useCallback(() => setFollowing(false), []);

  return { recenter, stopFollowing, following };
}
