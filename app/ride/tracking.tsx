import { useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { DriverCard } from '@/components/ride/DriverCard';
import { MinimizeButton } from '@/components/ride/MinimizeButton';
import { ReasonModal } from '@/components/ride/ReasonModal';
import { RideMap } from '@/components/ride/RideMap';
import { RideStatusSheet } from '@/components/ride/RideStatusSheet';
import { APPROACH_MS, useCancelRide, useRouteSimulation } from '@/features/ride';
import { rideService } from '@/services/ride.service';
import { useRideStore } from '@/store/ride.store';
import { ROUTES } from '@/constants/routes';
import { radius, spacing, useTheme } from '@/theme';
import { notify as showMessage } from '@/utils/dialog';
import { formatPrice } from '@/utils/format';
import { offset } from '@/utils/geo';

/** Frais d'annulation quand le chauffeur est déjà au point de départ. */
const LATE_CANCEL_FEE = 10;

const CANCEL_REASONS = [
  'reasons.passenger.waitTooLong',
  'reasons.passenger.changedMind',
  'reasons.passenger.wrongAddress',
  'reasons.passenger.driverAskedCancel',
  'reasons.passenger.driverNotMoving',
  'reasons.other',
];

/**
 * Suivi du chauffeur. Glisser ← (iPhone), retour Android ou flèche ↓ : la course est RÉDUITE,
 * pas annulée (reprise depuis la carte « Course en cours » de l'accueil). Les alertes continuent.
 */
export default function TrackingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const rideId = useRideStore((s) => s.activeRideId);
  const pickup = useRideStore((s) => s.pickup);
  const offer = useRideStore((s) => s.acceptedOffer);
  const stageStartedAt = useRideStore((s) => s.stageStartedAt);
  const setStage = useRideStore((s) => s.setStage);
  const reset = useRideStore((s) => s.reset);
  const cancel = useCancelRide();
  const [cancelOpen, setCancelOpen] = useState(false);

  const start = useMemo(() => (pickup ? offset(pickup.coords) : null), [pickup]);
  const { position, progress, done } = useRouteSimulation(start, pickup?.coords, APPROACH_MS, stageStartedAt);

  if (!rideId || !pickup || !offer) return <Redirect href={ROUTES.passenger.home} />;

  const eta = Math.max(1, Math.ceil(offer.etaMinutes * (1 - progress)));

  const startRide = () => {
    void rideService.setStatus(rideId, 'in_progress');
    setStage('in-progress');
    router.replace(ROUTES.ride.inProgress);
  };

  const confirmCancel = async (reason: string) => {
    setCancelOpen(false);
    await cancel.mutateAsync({ rideId, reason, fee: done ? LATE_CANCEL_FEE : 0 });
    reset();
    if (done) showMessage(t('ride.cancelledWithFee', { fee: formatPrice(LATE_CANCEL_FEE) }));
    router.dismissTo(ROUTES.passenger.home);
  };

  return (
    <View style={styles.flex}>
      <RideMap pickup={pickup.coords} driver={position} />
      <MinimizeButton fallback={ROUTES.passenger.home} />

      <RideStatusSheet
        title={done ? t('ride.driverArrived') : t('ride.driverComing', { minutes: eta })}
        subtitle={done ? t('ride.driverArrivedHint') : pickup.title}
      >
        <View style={[styles.progress, { backgroundColor: colors.border }]}>
          <View style={[styles.bar, { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` }]} />
        </View>

        <DriverCard
          driver={offer.driver}
          right={<AppText variant="heading" color="primary">{formatPrice(offer.price)}</AppText>}
        />

        <View style={styles.actions}>
          <IconButton
            icon="call-outline"
            variant="floating"
            color="primary"
            accessibilityLabel={t('ride.call')}
            onPress={() => void Linking.openURL('tel:0600000000')}
          />
          <IconButton
            icon="chatbubble-ellipses-outline"
            variant="floating"
            color="primary"
            accessibilityLabel={t('ride.message')}
            onPress={() => router.push(ROUTES.chat(rideId, offer.driver.name))}
          />
          <View style={styles.flex}>
            {done ? (
              <Button label={t('ride.startRide')} icon="play" onPress={startRide} />
            ) : (
              <Button label={t('ride.cancelRide')} variant="secondary" onPress={() => setCancelOpen(true)} loading={cancel.isPending} />
            )}
          </View>
        </View>
        {done ? (
          <Button label={t('ride.cancelRide')} variant="ghost" onPress={() => setCancelOpen(true)} loading={cancel.isPending} />
        ) : null}
      </RideStatusSheet>

      <ReasonModal
        visible={cancelOpen}
        title={t('ride.cancelTitle')}
        reasons={CANCEL_REASONS}
        warning={done ? t('ride.lateCancelWarning', { fee: formatPrice(LATE_CANCEL_FEE) }) : t('ride.cancelDriverMessage')}
        confirmLabel={t('ride.cancelRide')}
        onConfirm={(reason) => void confirmCancel(reason)}
        onClose={() => setCancelOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progress: { height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 4, borderRadius: radius.pill },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
