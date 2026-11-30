import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { useDriverStore } from '@/features/driver/driver.store';
import { isLocationServiceEnabled, readPermissionStatus } from './location.permissions';
import { useLocationStore } from './location.store';

/**
 * Suivi GPS continu, UNIQUE pour toute l'app (monté dans le layout racine) :
 * - démarre dès que la permission est accordée (sans jamais la demander lui-même) ;
 * - se met en pause quand l'app passe en arrière-plan, repart au retour (batterie) ;
 * - plus précis quand le chauffeur est en ligne.
 */
export function useLocationTracker() {
  const status = useLocationStore((s) => s.status);
  const driverOnline = useDriverStore((s) => s.online);
  const precise = driverOnline;

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    const { setStatus, setPosition } = useLocationStore.getState();

    const stop = () => {
      subscription?.remove();
      subscription = null;
    };

    const start = async () => {
      stop();
      const permission = await readPermissionStatus();
      if (cancelled) return;
      if (permission !== 'granted') {
        setStatus(permission);
        return;
      }
      if (!(await isLocationServiceEnabled())) {
        setStatus('servicesDisabled');
        return;
      }
      setStatus('granted');
      try {
        // Affichage immédiat de la dernière position connue, puis position fraîche
        const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
        if (last && !cancelled) setPosition(last.coords, last.coords.accuracy);
        const sub = await Location.watchPositionAsync(
          {
            accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced,
            timeInterval: precise ? 3000 : 5000,
            distanceInterval: precise ? 10 : 20,
          },
          (pos) => setPosition({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }, pos.coords.accuracy),
        );
        if (cancelled) sub.remove();
        else subscription = sub;
      } catch {
        // Position indisponible (intérieur, GPS en cours d'acquisition…) : on réessaiera au prochain retour au premier plan
      }
    };

    void start();
    // Retour au premier plan : on relit la permission (elle a pu changer dans Réglages) et on relance
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void start();
      else stop();
    });

    return () => {
      cancelled = true;
      stop();
      appState.remove();
    };
    // `status` : relance quand l'utilisateur accorde la permission depuis l'app
  }, [status, precise]);
}
