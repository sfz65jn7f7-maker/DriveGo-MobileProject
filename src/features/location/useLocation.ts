import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import * as Location from 'expo-location';
import { isLocationServiceEnabled, requestForegroundPermission } from './location.permissions';
import { useLocationStore } from './location.store';
import type { Coords } from '@/types';

/**
 * Accès à la position partagée (mise à jour en continu par useLocationTracker).
 * `refresh` force une lecture immédiate, `request` demande la permission.
 */
export function useLocation() {
  const status = useLocationStore((s) => s.status);
  const coords = useLocationStore((s) => s.coords);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (): Promise<Coords | null> => {
    const { setStatus, setPosition } = useLocationStore.getState();
    setLoading(true);
    try {
      if (!(await isLocationServiceEnabled())) {
        setStatus('servicesDisabled');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const next = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setPosition(next, pos.coords.accuracy);
      return next;
    } catch {
      return useLocationStore.getState().coords;
    } finally {
      setLoading(false);
    }
  }, []);

  const request = useCallback(async () => {
    const next = await requestForegroundPermission();
    // Le tracker démarre automatiquement quand le statut passe à « granted »
    useLocationStore.getState().setStatus(next);
    if (next === 'granted') await refresh();
    return next;
  }, [refresh]);

  return { status, coords, loading, request, refresh, openSettings: () => Linking.openSettings() };
}
