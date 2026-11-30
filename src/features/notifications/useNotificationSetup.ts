import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { setupNotifications } from './alerts';

/**
 * Initialise les notifications et ouvre l'écran lié quand l'utilisateur touche une notification.
 * `ready` : la navigation est montée (session et réglages chargés). Avant, on n'ouvre rien,
 * sinon expo-router signale une navigation avant le montage du layout racine.
 */
export function useNotificationSetup(ready: boolean) {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void setupNotifications();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || !ready) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string') return;
      router.push(url as never);
      // Sans cela, la même notification rouvrirait l'écran à chaque lancement de l'app
      Notifications.clearLastNotificationResponse();
    };
    // App lancée en touchant une notification
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router, ready]);
}
