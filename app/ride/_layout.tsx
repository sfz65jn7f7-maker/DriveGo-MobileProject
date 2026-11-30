import { Stack } from 'expo-router';

/**
 * Parcours de course (plein écran, sans onglets).
 * Le geste retour est autorisé partout : sur les écrans de course il RÉDUIT la course
 * (la pile ne contient que l'écran courant, donc retour = accueil) ; l'annulation passe
 * toujours par un bouton avec motif et confirmation.
 */
export default function RideLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="completed" options={{ animation: 'fade' }} />
    </Stack>
  );
}
