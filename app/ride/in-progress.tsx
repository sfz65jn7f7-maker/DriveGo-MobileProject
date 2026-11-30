import { useEffect, useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { MinimizeButton } from '@/components/ride/MinimizeButton';
import { ReasonModal } from '@/components/ride/ReasonModal';
import { RideMap } from '@/components/ride/RideMap';
import { RideStatusSheet } from '@/components/ride/RideStatusSheet';
import { RouteSummary } from '@/components/ride/RouteSummary';
import { RIDE_MS, useRouteSimulation } from '@/features/ride';
import { useSettingsStore } from '@/features/settings/settings.store';
import { rideService } from '@/services/ride.service';
import { useRideStore } from '@/store/ride.store';
import { ROUTES } from '@/constants/routes';
import { layout, radius, spacing, useTheme } from '@/theme';
import { ask, notify as showMessage } from '@/utils/dialog';
import { estimateMinutes, roadDistanceKm } from '@/utils/geo';

/** Numéro de la police au Maroc. */
const POLICE = '19';

const PROBLEMS = [
  'reasons.problem.unsafeDriving',
  'reasons.problem.wrongRoute',
  'reasons.problem.vehicleIssue',
  'reasons.problem.behaviour',
  'reasons.problem.priceDispute',
  'reasons.other',
];

/** Course en cours. Glisser ← / flèche ↓ : course réduite (elle continue, les alertes aussi). */
export default function InProgressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const rideId = useRideStore((s) => s.activeRideId);
  const pickup = useRideStore((s) => s.pickup);
  const destination = useRideStore((s) => s.destination);
  const offer = useRideStore((s) => s.acceptedOffer);
  const stageStartedAt = useRideStore((s) => s.stageStartedAt);
  const setStage = useRideStore((s) => s.setStage);
  const contacts = useSettingsStore((s) => s.emergencyContacts);
  const [reportOpen, setReportOpen] = useState(false);

  const { position, progress, done } = useRouteSimulation(pickup?.coords, destination?.coords, RIDE_MS, stageStartedAt);

  useEffect(() => {
    if (!done) return;
    setStage('completed');
    router.replace(ROUTES.ride.completed);
  }, [done, setStage, router]);

  if (!rideId || !pickup || !destination) return <Redirect href={ROUTES.passenger.home} />;

  const totalMin = estimateMinutes(roadDistanceKm(pickup.coords, destination.coords));
  const remaining = Math.max(1, Math.ceil(totalMin * (1 - progress)));

  const shareTrip = () =>
    void Share.share({
      message: t('ride.shareMessage', {
        driver: offer?.driver.name ?? '',
        plate: offer?.driver.vehicle.plate ?? '',
        destination: destination.title,
        minutes: remaining,
      }),
    });

  const sos = async () => {
    const contact = contacts[0];
    const ok = await ask(
      t('ride.sosTitle'),
      contact ? t('ride.sosContact', { name: contact.name }) : t('ride.sosPolice'),
      t('ride.sosCall'),
      t('common.cancel'),
    );
    if (ok) void Linking.openURL(`tel:${contact?.phone ?? POLICE}`);
  };

  const report = async (reason: string) => {
    setReportOpen(false);
    await rideService.reportProblem(rideId, reason);
    showMessage(t('ride.reportSentTitle'), t('ride.reportSentMessage'));
  };

  const stopHere = async (reason: string | null) => {
    setReportOpen(false);
    const ok = await ask(t('ride.stopHereTitle'), t('ride.stopHereMessage'), t('ride.stopHere'), t('common.cancel'));
    if (!ok) return;
    await rideService.stopEarly(rideId, reason);
    setStage('completed');
    router.replace(ROUTES.ride.completed);
  };

  return (
    <View style={styles.flex}>
      <RideMap pickup={pickup.coords} destination={destination.coords} driver={position} showRoute />
      <MinimizeButton fallback={ROUTES.passenger.home} />

      <View style={[styles.sosBox, { top: insets.top + spacing.md }]}>
        <IconButton icon="shield-checkmark" variant="floating" color="danger" accessibilityLabel={t('ride.sosTitle')} onPress={sos} />
      </View>

      <RideStatusSheet title={t('ride.onTheWay', { place: destination.title })} subtitle={t('ride.arrivalIn', { minutes: remaining })}>
        <View style={[styles.progress, { backgroundColor: colors.border }]}>
          <View style={[styles.bar, { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <RouteSummary from={pickup.title} to={destination.title} compact />
        {offer ? (
          <AppText variant="caption" color="textSecondary">
            {offer.driver.name} · {offer.driver.vehicle.brand} {offer.driver.vehicle.model} · {offer.driver.vehicle.plate}
          </AppText>
        ) : null}
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button label={t('ride.shareTrip')} icon="share-social-outline" variant="secondary" onPress={shareTrip} />
          </View>
          <IconButton
            icon="chatbubble-ellipses-outline"
            variant="floating"
            color="primary"
            accessibilityLabel={t('ride.message')}
            onPress={() => router.push(ROUTES.chat(rideId, offer?.driver.name))}
          />
        </View>
        <Button label={t('ride.reportProblem')} icon="flag-outline" variant="ghost" onPress={() => setReportOpen(true)} />
      </RideStatusSheet>

      <ReasonModal
        visible={reportOpen}
        title={t('ride.reportProblem')}
        reasons={PROBLEMS}
        confirmLabel={t('ride.sendReport')}
        onConfirm={(reason) => void report(reason)}
        secondary={{ label: t('ride.stopHere'), onPress: (reason) => void stopHere(reason) }}
        onClose={() => setReportOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sosBox: { position: 'absolute', end: layout.screenPadding },
  progress: { height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 4, borderRadius: radius.pill },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
