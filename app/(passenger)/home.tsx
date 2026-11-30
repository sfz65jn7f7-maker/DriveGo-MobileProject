import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type MapView from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { HeaderAvatar } from '@/components/common/HeaderAvatar';
import { NotificationBell } from '@/components/common/NotificationBell';
import { AppMap } from '@/components/map/AppMap';
import { PlaceMarker } from '@/components/map/PlaceMarker';
import { RoutePolyline } from '@/components/map/RoutePolyline';
import { BookingSheet } from '@/components/ride/BookingSheet';
import type { BookingSheetHandle, SheetMode } from '@/components/ride/BookingSheet';
import { useLocation } from '@/features/location/useLocation';
import { useRecenterMap } from '@/features/location/useRecenterMap';
import { activeRideRoute } from '@/features/ride';
import { useRideStore } from '@/store/ride.store';
import { useUiStore } from '@/store/ui.store';
import { layout, radius, shadows, spacing, useTheme } from '@/theme';
import { regionFor } from '@/utils/geo';

/**
 * Accueil passager : carte plein écran + panneau de réservation (bottom sheet).
 * Toute la réservation (recherche du lieu, prix, paiement) se fait ici, sans changer de page.
 */
export default function PassengerHome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const sheetRef = useRef<BookingSheetHandle>(null);
  const location = useLocation();
  const { status, coords, request, openSettings } = location;
  const { recenter, stopFollowing, following } = useRecenterMap(mapRef, coords, location);

  const activeRideId = useRideStore((s) => s.activeRideId);
  const stage = useRideStore((s) => s.stage);
  const stageStartedAt = useRideStore((s) => s.stageStartedAt);
  const driverArrived = useRideStore((s) => s.alertsSent.includes('arrived'));
  const pickup = useRideStore((s) => s.pickup);
  const destination = useRideStore((s) => s.destination);

  const [mode, setMode] = useState<SheetMode>('idle');
  const [sheetIndex, setSheetIndex] = useState(0);
  const [collapsedHeight, setCollapsedHeight] = useState(160);

  // Ouverture demandée depuis un autre écran (« Réserver une course », « Modifier mon prix »)
  const pendingSheet = useUiStore((s) => s.pendingSheet);
  useEffect(() => {
    if (!pendingSheet) return;
    const id = setTimeout(() => {
      if (pendingSheet === 'price') sheetRef.current?.openConfirm();
      else sheetRef.current?.openSearch();
      useUiStore.getState().clearSheetRequest();
    }, 350);
    return () => clearTimeout(id);
  }, [pendingSheet]);

  // Trajet choisi : la carte cadre départ + arrivée (et arrête de suivre l'utilisateur)
  const preview = mode === 'confirm' && pickup && destination ? { from: pickup.coords, to: destination.coords } : null;
  useEffect(() => {
    if (!preview) return;
    stopFollowing();
    mapRef.current?.animateToRegion(regionFor([preview.from, preview.to]), 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview?.from.latitude, preview?.from.longitude, preview?.to.latitude, preview?.to.longitude]);

  const locationOff =
    status === 'denied' || status === 'blocked' || status === 'servicesDisabled' || status === 'undetermined';
  const blocked = status === 'blocked' || status === 'servicesDisabled';

  const idleHeader = (
    <>
      {activeRideId ? (
        <Card onPress={() => router.push(activeRideRoute(stage, stageStartedAt))} style={styles.resume}>
          <Ionicons name="car-sport" size={24} color={colors.primary} />
          <View style={styles.flex}>
            <AppText variant="subheading">{t(stage === 'completed' ? 'home.rideFinished' : 'home.activeRide')}</AppText>
            <AppText variant="caption" color="textSecondary">
              {t(
                stage === 'completed'
                  ? 'home.rideFinishedHint'
                  : stage === 'tracking' && driverArrived
                    ? 'ride.driverArrived'
                    : `home.stage.${stage ?? 'offers'}`,
              )}
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </Card>
      ) : null}
      {locationOff ? (
        <Card style={styles.permission}>
          <AppText variant="subheading">{t('home.permissionTitle')}</AppText>
          <AppText color="textSecondary">{t('home.permissionMessage')}</AppText>
          <Button
            label={blocked ? t('home.openSettings') : t('home.enableLocation')}
            onPress={blocked ? openSettings : request}
          />
        </Card>
      ) : null}
    </>
  );

  return (
    <View style={styles.flex}>
      <AppMap ref={mapRef} onPanDrag={stopFollowing}>
        {preview ? <PlaceMarker coordinate={preview.from} kind="pickup" /> : null}
        {preview ? <PlaceMarker coordinate={preview.to} kind="destination" /> : null}
        {preview ? <RoutePolyline coordinates={[preview.from, preview.to]} /> : null}
      </AppMap>

      {/* Avatar flottant en haut à gauche, cloche à droite (même position partout dans l'appli) */}
      <View style={[styles.top, { top: insets.top + spacing.md }]}>
        <View style={[styles.avatarRing, { backgroundColor: colors.surface }, shadows.sm]}>
          <HeaderAvatar size={40} />
        </View>
        <NotificationBell />
      </View>

      {/* Recentrer : juste au-dessus du panneau replié, masqué quand il est ouvert */}
      {sheetIndex === 0 ? (
        <View style={[styles.recenter, { bottom: collapsedHeight + spacing.md }]}>
          <IconButton
            icon={following ? 'navigate' : 'locate-outline'}
            variant="floating"
            accessibilityLabel={t('home.recenter')}
            onPress={recenter}
          />
        </View>
      ) : null}

      <BookingSheet
        ref={sheetRef}
        idleHeader={idleHeader}
        onModeChange={setMode}
        onIndexChange={setSheetIndex}
        onCollapsedHeight={setCollapsedHeight}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: {
    position: 'absolute',
    start: layout.screenPadding,
    end: layout.screenPadding,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  avatarRing: { borderRadius: radius.pill, padding: 2 },
  recenter: { position: 'absolute', end: layout.screenPadding },
  permission: { gap: spacing.sm },
  resume: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
