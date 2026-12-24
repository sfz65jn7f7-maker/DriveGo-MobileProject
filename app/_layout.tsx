import '@/i18n';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LogBox } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from '@expo-google-fonts/geist';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, useTheme } from '@/theme';
import { useAuthStore } from '@/features/auth/auth.store';
import { useSettingsStore } from '@/features/settings/settings.store';
import { AnimatedSplash } from '@/components/common/AnimatedSplash';
import { InAppAlert } from '@/components/common/InAppAlert';
import { useNotificationSetup } from '@/features/notifications/useNotificationSetup';
import { useLocationTracker } from '@/features/location/useLocationTracker';
import { useActiveRideWatcher } from '@/features/ride/useActiveRideWatcher';
import { useRideRealtime } from '@/features/ride/useRideRealtime';
import { queryClient } from '@/services/queryClient';

void SplashScreen.preventAutoHideAsync();

/**
 * Avertissement interne à @gorhom/bottom-sheet (5.2.x) avec Reanimated 4 : la bibliothèque passe
 * des dépendances à des hooks qui les ignorent sur mobile. Sans effet sur l'app ; masqué pour garder
 * des logs lisibles. À retirer quand la bibliothèque sera corrigée.
 */
LogBox.ignoreLogs(['[Reanimated] Dependencies should only be used on the web']);


/** UNIQUE point de décision du rôle : le groupe de pages affiché dépend de l'état d'authentification. */
function RootNavigator() {
  const { isDark, colors } = useTheme();
  // Mouvement réduit (réglage système) : transitions en fondu au lieu du glissement.
  const reducedMotion = useReducedMotion();
  // Thème de navigation aligné sur la palette : pas de flash blanc entre deux écrans en mode sombre.
  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [isDark, colors]);
  const user = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const authReady = useAuthStore((s) => s.isReady);
  const settingsReady = useSettingsStore((s) => s.isHydrated);

  useEffect(() => {
    void useAuthStore.getState().hydrate();
  }, []);
  // Police Geist : l'écran de démarrage reste affiché jusqu'à son chargement (ou son échec)
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const ready = authReady && settingsReady && (fontsLoaded || !!fontError);
  // Canaux Android, et ouverture de l'écran lié quand on touche une notification (une fois la navigation prête)
  useNotificationSetup(ready);
  // Position GPS suivie en continu et partagée par tous les écrans
  useLocationTracker();
  // Alertes de la course active, même quand son écran est fermé
  useActiveRideWatcher();
  // Offres et statut de la course active reçus en temps réel
  useRideRealtime();
  // Écran de démarrage animé : affiché au lancement, retiré après son fondu de sortie
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  const splash = splashDone ? null : <AnimatedSplash ready={ready} onFinish={finishSplash} />;

  if (!ready) return splash;

  const isLoggedOut = !user;
  const isPassenger = !!user && activeRole === 'passenger';
  const isDriver = !!user && activeRole === 'driver' && user.driverStatus === 'approved';
  const isDriverPending = !!user && activeRole === 'driver' && user.driverStatus !== 'approved';

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'auto'} />
      {/* iPhone : glisser depuis n'importe où sur l'écran pour revenir (sauf écrans avec carte) */}
      <Stack
        screenOptions={{
          headerShown: false,
          fullScreenGestureEnabled: true,
          animation: reducedMotion ? 'fade' : 'default',
        }}
      >
        <Stack.Screen name="index" />

        <Stack.Protected guard={isLoggedOut}>
          <Stack.Screen name="(onboarding)" />
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        <Stack.Protected guard={isPassenger}>
          <Stack.Screen name="(passenger)" />
          {/* Carte : glissement depuis le bord seulement, pour ne pas gêner le déplacement de la carte */}
          <Stack.Screen name="ride" options={{ fullScreenGestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Protected guard={isDriver}>
          <Stack.Screen name="(driver)" />
          <Stack.Screen name="driver-ride" options={{ fullScreenGestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Protected guard={isDriverPending}>
          <Stack.Screen name="pending-validation" />
        </Stack.Protected>

        {/* Pages communes aux deux rôles */}
        <Stack.Protected guard={!!user}>
          {/* Rangées de pastilles défilantes : glissement depuis le bord seulement */}
          <Stack.Screen name="carpool" options={{ fullScreenGestureEnabled: false }} />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="wallet" />
          <Stack.Screen name="help" />
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
      {/* Bannière d'alerte affichée par-dessus tous les écrans */}
      <InAppAlert />
      {splash}
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <RootNavigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}