import { AppState, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { useSettingsStore } from '@/features/settings/settings.store';
import { notificationService } from '@/services/notification.service';
import { queryClient } from '@/services/queryClient';
import { useAlertStore } from './alert.store';

export type AlertKind = 'ride' | 'message' | 'request';

/** Vibration jouée avec la bannière in-app, selon le type d'alerte. */
const VIBRATION: Record<AlertKind, number[]> = {
  ride: [0, 250, 150, 250],
  request: [0, 400, 200, 400, 200, 400],
  message: [0, 200],
};

let ready = false;

/** À appeler une fois au démarrage : comportement des notifications quand l'app est ouverte. */
export async function setupNotifications() {
  if (ready) return;
  ready = true;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const inApp = notification.request.content.data?.inApp === true;
      const sound = useSettingsStore.getState().notifications.sound;
      return {
        // App ouverte : la bannière in-app suffit, on garde le son et l'entrée dans le centre de notifications
        shouldShowBanner: !inApp,
        shouldShowList: true,
        shouldPlaySound: sound,
        shouldSetBadge: false,
      };
    },
  });
}

async function hasPermission() {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    // Ex. Expo Go sans module de notifications : on se contente de la bannière in-app
    return false;
  }
}

/** Le type d'alerte est-il activé dans Paramètres › Notifications ? */
function isEnabled(kind: AlertKind) {
  const { notifications, driverPrefs } = useSettingsStore.getState();
  if (kind === 'ride') return notifications.rides;
  if (kind === 'message') return notifications.messages;
  return driverPrefs.alertSound;
}

type AlertInput = {
  kind: AlertKind;
  title: string;
  body: string;
  url?: string;
  /** Déjà affichée par le téléphone (programmée en arrière-plan) : on l'ajoute seulement à la liste. */
  silent?: boolean;
};

/**
 * Alerte unique pour toute l'app :
 * - app ouverte → bannière in-app + son + vibration ;
 * - app en arrière-plan → notification système avec son ;
 * - ajout dans la liste « Notifications » (badge de la cloche).
 */
export async function notify({ kind, title, body, url, silent }: AlertInput) {
  if (!isEnabled(kind)) return;
  const { notifications } = useSettingsStore.getState();
  const foreground = AppState.currentState === 'active';

  notificationService.add({ type: kind === 'message' ? 'system' : 'ride', title, body });
  void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  if (silent) return;

  if (foreground) {
    useAlertStore.getState().show({ kind, title, body, url });
    if (notifications.sound) Vibration.vibrate(VIBRATION[kind]);
  }

  if (!notifications.push) return;
  if (!(await hasPermission())) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: notifications.sound ? 'default' : undefined, data: { url, inApp: foreground } },
      trigger: null,
    });
  } catch {
    // Notification système indisponible : la bannière in-app a déjà prévenu l'utilisateur.
  }
}

/**
 * Programme une notification système dans `seconds` secondes.
 * Sert quand l'app passe en arrière-plan : le JavaScript est alors mis en pause par le téléphone,
 * c'est donc le système qui doit sonner au bon moment (ex. « Votre chauffeur est arrivé », écran verrouillé).
 * Renvoie l'identifiant à annuler au retour dans l'app, ou null si rien n'a été programmé.
 */
export async function scheduleAlert({ kind, title, body, url }: Omit<AlertInput, 'silent'>, seconds: number) {
  if (!isEnabled(kind)) return null;
  const { notifications } = useSettingsStore.getState();
  if (!notifications.push) return null;
  try {
    // Pas de demande de permission ici : l'app passe en arrière-plan, la fenêtre ne serait pas vue
    if (!(await Notifications.getPermissionsAsync()).granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: notifications.sound ? 'default' : undefined, data: { url } },
      trigger: {
        type: SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
      },
    });
  } catch {
    return null;
  }
}

/** Annule une notification programmée (sans effet si elle a déjà été affichée). */
export function cancelScheduledAlert(id: string) {
  void Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}
