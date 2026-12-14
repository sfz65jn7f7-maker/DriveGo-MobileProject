import { Alert } from 'react-native';

/** Confirmation native (Alert iOS) : renvoie true si l'utilisateur confirme. */
export function ask(title: string, message: string, confirmLabel: string, cancelLabel: string): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Message d'information (Alert iOS). */
export function notify(title: string, message?: string) {
  Alert.alert(title, message);
}
