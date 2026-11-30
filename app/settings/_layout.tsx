import { Stack } from 'expo-router';

export default function SectionLayout() {
  // iPhone : retour en glissant depuis n'importe où sur l'écran
  return <Stack screenOptions={{ headerShown: false, fullScreenGestureEnabled: true }} />;
}
