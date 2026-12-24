import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type MapView from 'react-native-maps';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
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
import { layout, pressScale, radius, spacing, useTheme } from '@/theme';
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
        <PressableScale
          onPress={() => router.push(activeRideRoute(stage, stageStartedAt))}
          scale={pressScale.card}
          accessibilityRole="button"
          style={[styles.resume, { backgroundColor: colors.fill }]}
        >
          <View style={[styles.live, { backgroundColor: colors.brand }]}>
            <Icon name="car.fill" size={16} color={colors.onBrand} weight="semibold" />
          </View>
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
          <Icon name="chevron.forward" size={14} color={colors.textSecondary} weight="semibold" />
        </PressableScale>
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
        <GlassSurface style={styles.avatarRing}>
          <HeaderAvatar size={40} />
        </GlassSurface>
        <NotificationBell />
      </View>

      {/* Recentrer : juste au-dessus du panneau replié, masqué quand il est ouvert */}
      {sheetIndex === 0 ? (
        <View style={[styles.recenter, { bottom: collapsedHeight + spacing.md }]}>
          <IconButton
            symbol={following ? 'location.fill' : 'location'}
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
  avatarRing: { borderRadius: radius.pill, padding: 4 },
  recenter: { position: 'absolute', end: layout.screenPadding },
  permission: { gap: spacing.sm },
  resume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
  },
  live: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
