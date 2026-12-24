import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type MapView from 'react-native-maps';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { HeaderAvatar } from '@/components/common/HeaderAvatar';
import { NotificationBell } from '@/components/common/NotificationBell';
import { AppMap } from '@/components/map/AppMap';
import { useDriverStore, useEarnings, useIncomingRequests } from '@/features/driver';
import { useLocation } from '@/features/location/useLocation';
import { useRecenterMap } from '@/features/location/useRecenterMap';
import { ROUTES } from '@/constants/routes';
import { layout, pressScale, radius, spacing, useTheme } from '@/theme';
import { formatPrice } from '@/utils/format';

/**
 * Accueil chauffeur (façon Uber Driver) : carte plein écran, gains du jour en pastille en haut,
 * panneau noir en bas avec l'état « en ligne » et le grand bouton pour passer en ligne / hors ligne.
 */
export default function DriverDashboard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  // État « en ligne » mémorisé (store persistant) : il survit au redémarrage de l'app
  const online = useDriverStore((s) => s.online);
  const setOnline = useDriverStore((s) => s.setOnline);
  const activeRequest = useDriverStore((s) => s.activeRequest);
  const location = useLocation();
  // Position partagée, suivie en continu (plus précise quand le chauffeur est en ligne)
  const { recenter, stopFollowing, following } = useRecenterMap(mapRef, location.coords, location);
  const { data: requests } = useIncomingRequests();
  const { data: earnings } = useEarnings();
  const count = online ? (requests?.length ?? 0) : 0;

  const toggleOnline = () => {
    void Haptics.impactAsync(online ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    setOnline(!online);
  };

  return (
    <View style={styles.flex}>
      <AppMap ref={mapRef} onPanDrag={stopFollowing} />

      {/* Haut : avatar, gains du jour (au centre), cloche */}
      <View style={[styles.top, { top: insets.top + spacing.md }]}>
        <GlassSurface style={styles.avatarRing}>
          <HeaderAvatar size={40} />
        </GlassSurface>
        <Pressable
          onPress={() => router.navigate(ROUTES.driver.earnings)}
          accessibilityRole="button"
          accessibilityLabel={`${t('earnings.today')} ${formatPrice(earnings?.today ?? 0)}`}
        >
          <GlassSurface interactive style={styles.earnings}>
            <AppText variant="subheading" style={styles.tabular}>
              {formatPrice(earnings?.today ?? 0)}
            </AppText>
          </GlassSurface>
        </Pressable>
        <NotificationBell />
      </View>

      <View style={styles.bottom}>
        <View style={styles.recenter}>
          <IconButton
            symbol={following ? 'location.fill' : 'location'}
            variant="floating"
            accessibilityLabel={t('home.recenter')}
            onPress={recenter}
          />
        </View>

        {activeRequest ? (
          <PressableScale
            onPress={() => router.push(ROUTES.driver.ride)}
            scale={pressScale.card}
            accessibilityRole="button"
            style={[styles.resume, { backgroundColor: colors.brand }]}
          >
            <Icon name="car.fill" size={18} color={colors.onBrand} weight="semibold" />
            <AppText variant="subheading" color="onBrand" style={styles.flex}>
              {t('driver.resumeRide')}
            </AppText>
            <Icon name="chevron.forward" size={14} color={colors.onBrand} weight="semibold" />
          </PressableScale>
        ) : null}

        <View style={[styles.panel, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: online ? colors.success : colors.textSecondary }]} />
            <View style={styles.flex}>
              <AppText variant="heading">{online ? t('driver.online') : t('driver.offline')}</AppText>
              <AppText variant="caption" color="textSecondary">
                {online ? t('driver.onlineHint') : t('driver.offlineHint')}
              </AppText>
            </View>
          </View>

          {online && count ? (
            <Button label={t('driver.seeRequests', { count })} symbol="bolt.fill" onPress={() => router.navigate(ROUTES.driver.requests)} />
          ) : null}
          <Button
            label={online ? t('driver.goOffline') : t('driver.goOnline')}
            symbol={online ? 'pause.fill' : 'power'}
            variant={online ? 'secondary' : 'primary'}
            onPress={toggleOnline}
          />
          <Pressable
            onPress={() => router.push(ROUTES.carpool.publish)}
            accessibilityRole="button"
            hitSlop={8}
            style={styles.publish}
          >
            <Icon name="plus.circle" size={16} color={colors.textSecondary} weight="semibold" />
            <AppText variant="label" color="textSecondary">{t('carpoolTab.publish')}</AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  top: {
    position: 'absolute',
    start: layout.screenPadding,
    end: layout.screenPadding,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  avatarRing: { borderRadius: radius.pill, padding: 4 },
  earnings: { minHeight: 44, paddingHorizontal: spacing.xl, borderRadius: radius.pill, justifyContent: 'center' },
  bottom: {
    position: 'absolute',
    start: layout.screenPadding / 2,
    end: layout.screenPadding / 2,
    bottom: spacing.sm,
    gap: spacing.md,
  },
  recenter: { alignSelf: 'flex-end', marginEnd: layout.screenPadding / 2 },
  resume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
  },
  panel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  publish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: 32 },
});
