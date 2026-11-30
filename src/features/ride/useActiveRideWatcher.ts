import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { notify } from '@/features/notifications';
import { cancelScheduledAlert, scheduleAlert } from '@/features/notifications/alerts';
import { rideService } from '@/services/ride.service';
import { useRideStore } from '@/store/ride.store';
import { ROUTES } from '@/constants/routes';
import { APPROACH_MS, RIDE_MS, progressOf } from './simulation';

type RideSnapshot = ReturnType<typeof useRideStore.getState>;

type RideAlert = {
  key: string;
  /** Moment prévu (ms) */
  dueAt: number;
  /** Alerte intermédiaire : inutile si l'étape suivante est déjà atteinte (ex. « proche » après « arrivé ») */
  skipAfter?: number;
  title: string;
  body: string;
  url: string;
  /** Effet à appliquer quand le moment arrive (statut de la course, étape suivante) */
  effect?: () => void;
};

/** Les alertes de l'étape en cours, avec leur moment prévu. */
function rideAlerts(s: RideSnapshot, t: TFunction): RideAlert[] {
  if (!s.activeRideId || !s.stageStartedAt) return [];
  const rideId = s.activeRideId;
  const start = s.stageStartedAt;
  const name = s.acceptedOffer?.driver.name ?? '';
  const plate = s.acceptedOffer?.driver.vehicle.plate ?? '';
  const place = s.destination?.title ?? '';

  if (s.stage === 'tracking') {
    const arrivedAt = start + APPROACH_MS;
    return [
      {
        key: 'near',
        dueAt: start + APPROACH_MS * 0.75,
        skipAfter: arrivedAt,
        title: t('alerts.driverNearTitle'),
        body: t('alerts.driverNearBody', { name }),
        url: ROUTES.ride.tracking,
      },
      {
        key: 'arrived',
        dueAt: arrivedAt,
        title: t('alerts.driverArrivedTitle'),
        body: t('alerts.driverArrivedBody', { name, plate }),
        url: ROUTES.ride.tracking,
        effect: () => void rideService.setStatus(rideId, 'arriving'),
      },
    ];
  }
  if (s.stage === 'in-progress') {
    const endAt = start + RIDE_MS;
    return [
      {
        key: 'almost',
        dueAt: start + RIDE_MS * 0.85,
        skipAfter: endAt,
        title: t('alerts.almostTitle'),
        body: t('alerts.almostBody', { place }),
        url: ROUTES.ride.inProgress,
      },
      {
        key: 'end',
        dueAt: endAt,
        title: t('alerts.endTitle'),
        body: t('alerts.endBody', { place }),
        url: ROUTES.ride.completed,
        effect: () => {
          void rideService.setStatus(rideId, 'completed');
          // Course réduite terminée : l'accueil affiche « Course terminée · noter »
          useRideStore.getState().setStage('completed');
        },
      },
    ];
  }
  return [];
}

/**
 * Surveille la course active même quand son écran est fermé (course « réduite ») :
 * - app ouverte : alertes sonores au bon moment, une seule fois chacune ;
 * - app en arrière-plan ou téléphone verrouillé : le JavaScript est en pause, donc les alertes à venir
 *   sont confiées au système (notifications programmées), puis annulées au retour si elles n'ont pas sonné.
 * Monté une fois dans le layout racine.
 */
export function useActiveRideWatcher() {
  const { t } = useTranslation();
  const stage = useRideStore((s) => s.stage);

  useEffect(() => {
    if (stage !== 'tracking' && stage !== 'in-progress') return;
    /** Alertes confiées au système pendant l'arrière-plan : clé → { id, moment prévu } */
    const scheduled = new Map<string, { id: string; dueAt: number }>();

    const check = () => {
      const s = useRideStore.getState();
      const now = Date.now();
      for (const alert of rideAlerts(s, t)) {
        if (now < alert.dueAt || useRideStore.getState().alertsSent.includes(alert.key)) continue;
        useRideStore.getState().markAlert(alert.key);
        const shownBySystem = scheduled.get(alert.key);
        scheduled.delete(alert.key);
        alert.effect?.();
        // Étape suivante déjà atteinte : l'alerte intermédiaire n'a plus de sens
        if (alert.skipAfter && now >= alert.skipAfter && !shownBySystem) continue;
        void notify({ kind: 'ride', title: alert.title, body: alert.body, url: alert.url, silent: !!shownBySystem });
      }
    };

    const scheduleUpcoming = async () => {
      const s = useRideStore.getState();
      const now = Date.now();
      for (const alert of rideAlerts(s, t)) {
        if (alert.dueAt <= now || s.alertsSent.includes(alert.key) || scheduled.has(alert.key)) continue;
        const id = await scheduleAlert(
          { kind: 'ride', title: alert.title, body: alert.body, url: alert.url },
          (alert.dueAt - now) / 1000,
        );
        if (id) scheduled.set(alert.key, { id, dueAt: alert.dueAt });
      }
    };

    /** Annule ce qui n'a pas encore sonné ; garde ce qui a sonné pour ne pas le rejouer. */
    const cancelUpcoming = () => {
      const now = Date.now();
      for (const [key, { id, dueAt }] of scheduled) {
        if (dueAt > now) {
          cancelScheduledAlert(id);
          scheduled.delete(key);
        }
      }
    };

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') void scheduleUpcoming();
      if (state === 'active') {
        cancelUpcoming();
        check();
      }
    });

    check();
    const id = setInterval(check, 1000);
    return () => {
      clearInterval(id);
      appState.remove();
      // Course annulée ou terminée, ou déconnexion : plus rien ne doit sonner
      for (const { id: notificationId } of scheduled.values()) cancelScheduledAlert(notificationId);
    };
  }, [stage, t]);
}

/** Écran à ouvrir pour reprendre la course active. */
export function activeRideRoute(stage: RideSnapshot['stage'], stageStartedAt: number | null) {
  if (stage === 'offers') return ROUTES.ride.offers;
  if (stage === 'tracking') return ROUTES.ride.tracking;
  if (stage === 'in-progress') return progressOf(stageStartedAt, RIDE_MS) >= 1 ? ROUTES.ride.completed : ROUTES.ride.inProgress;
  if (stage === 'completed') return ROUTES.ride.completed;
  return ROUTES.ride.offers;
}
