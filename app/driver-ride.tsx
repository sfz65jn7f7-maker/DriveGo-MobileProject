import { useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { MinimizeButton } from '@/components/ride/MinimizeButton';
import { ReasonModal } from '@/components/ride/ReasonModal';
import { RideMap } from '@/components/ride/RideMap';
import { RideStatusSheet } from '@/components/ride/RideStatusSheet';
import { RouteSummary } from '@/components/ride/RouteSummary';
import { useDriverStore } from '@/features/driver';
import { DRIVER_TO_PICKUP_MS, DRIVER_TRIP_MS, useRouteSimulation } from '@/features/ride';
import { useSettingsStore } from '@/features/settings/settings.store';
import { config } from '@/constants/config';
import { ROUTES } from '@/constants/routes';
import { radius, spacing, useTheme } from '@/theme';
import { ask, notify as showMessage } from '@/utils/dialog';
import { formatPrice } from '@/utils/format';
import { offset } from '@/utils/geo';

type Phase = 'toPickup' | 'atPickup' | 'onTrip' | 'done';

/** Attente minimale avant « Passager absent » (raccourcie en mode démo). */
const NO_SHOW_WAIT_MS = config.useMocks ? 20_000 : 5 * 60_000;
/** Frais d'attente facturés au passager absent. */
const NO_SHOW_FEE = 10;

const CANCEL_REASONS = [
  'reasons.driver.passengerUnreachable',
  'reasons.driver.wrongAddress',
  'reasons.driver.vehicleIssue',
  'reasons.driver.tooFar',
  'reasons.driver.safety',
  'reasons.other',
];

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Course côté chauffeur : aller chercher le passager → course → encaissement.
 * Glisser ← / flèche ↓ : retour au tableau de bord, la course continue (« Reprendre la course »).
 */
export default function DriverRideScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const request = useDriverStore((s) => s.activeRequest);
  const acceptedAt = useDriverStore((s) => s.acceptedAt);
  const boardedAt = useDriverStore((s) => s.boardedAt);
  const setBoarded = useDriverStore((s) => s.setBoarded);
  const setActiveRequest = useDriverStore((s) => s.setActiveRequest);
  const navApp = useSettingsStore((s) => s.driverPrefs.navigationApp);
  const [cancelOpen, setCancelOpen] = useState(false);

  const start = useMemo(() => (request ? offset(request.pickup.coords, -0.01, 0.008) : null), [request]);
  const approach = useRouteSimulation(start, request?.pickup.coords, DRIVER_TO_PICKUP_MS, boardedAt ? null : acceptedAt);
  const trip = useRouteSimulation(request?.pickup.coords, request?.destination.coords, DRIVER_TRIP_MS, boardedAt);

  const phase: Phase = !boardedAt ? (approach.done ? 'atPickup' : 'toPickup') : trip.done ? 'done' : 'onTrip';

  // Compteur d'attente au point de départ (pour « Passager absent »)
  const arrivedAt = acceptedAt ? acceptedAt + DRIVER_TO_PICKUP_MS : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (phase !== 'atPickup') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase]);
  const waited = arrivedAt ? now - arrivedAt : 0;
  const canNoShow = waited >= NO_SHOW_WAIT_MS;

  if (!request) return <Redirect href={ROUTES.driver.dashboard} />;

  const target = phase === 'toPickup' || phase === 'atPickup' ? request.pickup : request.destination;
  const openNavigation = () => {
    const { latitude, longitude } = target.coords;
    const url =
      navApp === 'waze'
        ? `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`
        : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
    void Linking.openURL(url);
  };

  const close = () => {
    setActiveRequest(null);
    router.dismissTo(ROUTES.driver.dashboard);
  };

  const cancelRide = (_reason: string) => {
    setCancelOpen(false);
    showMessage(t('driverRide.cancelledTitle'), t('driverRide.cancelledMessage'));
    close();
  };

  const noShow = async () => {
    const ok = await ask(
      t('driverRide.noShowTitle'),
      t('driverRide.noShowMessage', { name: request.passengerName, fee: formatPrice(NO_SHOW_FEE) }),
      t('driverRide.noShowConfirm'),
      t('common.cancel'),
    );
    if (ok) close();
  };

  const driverPos =
    phase === 'toPickup' ? approach.position : phase === 'onTrip' ? trip.position : phase === 'atPickup' ? request.pickup.coords : request.destination.coords;
  const progress = phase === 'toPickup' ? approach.progress : phase === 'onTrip' ? trip.progress : 1;

  const titles: Record<Phase, string> = {
    toPickup: t('driverRide.toPickup', { name: request.passengerName }),
    atPickup: t('driverRide.atPickup'),
    onTrip: t('ride.onTheWay', { place: request.destination.title }),
    done: t('driverRide.done'),
  };
  const subtitle =
    phase === 'atPickup' ? t('driverRide.waiting', { time: mmss(waited) }) : phase === 'done' ? undefined : target.title;

  return (
    <View style={styles.flex}>
      <RideMap pickup={request.pickup.coords} destination={request.destination.coords} driver={driverPos} showRoute={phase !== 'toPickup'} />
      <MinimizeButton fallback={ROUTES.driver.dashboard} />

      <RideStatusSheet title={titles[phase]} subtitle={subtitle}>
        {phase !== 'done' && phase !== 'atPickup' ? (
          <View style={[styles.progress, { backgroundColor: colors.border }]}>
            <View style={[styles.bar, { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` }]} />
          </View>
        ) : null}

        <View style={styles.passenger}>
          <Avatar name={request.passengerName} size={44} />
          <View style={styles.flex}>
            <AppText variant="subheading">{request.passengerName}</AppText>
            <AppText variant="caption" color="textSecondary">{t('roles.passenger')}</AppText>
          </View>
          <AppText variant="heading" color="primary">{formatPrice(request.proposedPrice)}</AppText>
        </View>

        {phase === 'done' ? (
          <>
            <RouteSummary from={request.pickup.title} to={request.destination.title} compact />
            <AppText color="textSecondary">{t('driverRide.collectCash', { price: formatPrice(request.proposedPrice) })}</AppText>
            <Button label={t('driverRide.finish')} icon="checkmark-circle-outline" onPress={close} />
          </>
        ) : (
          <>
            <View style={styles.actions}>
              <IconButton icon="call-outline" variant="floating" color="primary" accessibilityLabel={t('ride.call')} onPress={() => void Linking.openURL('tel:0600000000')} />
              <IconButton
                icon="chatbubble-ellipses-outline"
                variant="floating"
                color="primary"
                accessibilityLabel={t('ride.message')}
                onPress={() => router.push(ROUTES.chat(request.id, request.passengerName))}
              />
              <IconButton icon="navigate-outline" variant="floating" color="primary" accessibilityLabel={t('driverRide.navigate')} onPress={openNavigation} />
              <View style={styles.flex}>
                {phase === 'atPickup' ? (
                  <Button label={t('driverRide.passengerOnBoard')} icon="play" onPress={setBoarded} />
                ) : phase === 'toPickup' ? (
                  <Button label={t('ride.cancelRide')} variant="secondary" onPress={() => setCancelOpen(true)} />
                ) : null}
              </View>
            </View>
            {phase === 'atPickup' ? (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button
                    label={canNoShow ? t('driverRide.noShow') : t('driverRide.noShowIn', { time: mmss(NO_SHOW_WAIT_MS - waited) })}
                    variant="secondary"
                    icon="person-remove-outline"
                    onPress={() => void noShow()}
                    disabled={!canNoShow}
                  />
                </View>
                <View style={styles.flex}>
                  <Button label={t('ride.cancelRide')} variant="ghost" onPress={() => setCancelOpen(true)} />
                </View>
              </View>
            ) : null}
          </>
        )}
      </RideStatusSheet>

      <ReasonModal
        visible={cancelOpen}
        title={t('ride.cancelTitle')}
        reasons={CANCEL_REASONS}
        warning={t('driverRide.cancelMessage')}
        confirmLabel={t('ride.cancelRide')}
        onConfirm={cancelRide}
        onClose={() => setCancelOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progress: { height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 4, borderRadius: radius.pill },
  passenger: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
});
