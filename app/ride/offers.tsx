import { useCallback, useEffect } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ErrorView } from '@/components/common/ErrorView';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { OfferCard } from '@/components/ride/OfferCard';
import { useAcceptOffer, useCancelRide, useRideOffers } from '@/features/ride';
import { notify } from '@/features/notifications';
import { useRideStore } from '@/store/ride.store';
import { useUiStore } from '@/store/ui.store';
import { ROUTES } from '@/constants/routes';
import { duration, radius, spacing, useTheme } from '@/theme';
import type { DriverOffer } from '@/types';
import { ask } from '@/utils/dialog';
import { formatPrice } from '@/utils/format';

const pulseLoop = {
  animationDuration: duration.loop - 500,
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
  animationTimingFunction: 'ease-in-out',
} as const;
const pulseScale = {
  ...pulseLoop,
  animationName: { from: { transform: [{ scale: 0.55 }], opacity: 0.6 }, to: { transform: [{ scale: 1 }], opacity: 0 } },
};
const pulseFade = { ...pulseLoop, animationName: { from: { opacity: 0.1 }, to: { opacity: 0.5 } } };

/** Ondes qui pulsent autour de la voiture pendant la recherche de chauffeurs (monochrome). */
function SearchingPulse() {
  const { colors } = useTheme();
  // Mouvement réduit : la pulsation devient un simple fondu.
  const reduced = useReducedMotion();
  return (
    <View style={styles.pulseBox}>
      <Animated.View style={[styles.pulse, { borderColor: colors.text }, reduced ? pulseFade : pulseScale]} />
      <View style={[styles.pulseRing, { backgroundColor: colors.surface }]} />
      <View style={[styles.pulseCore, { backgroundColor: colors.primary }]}>
        <Icon name="car.fill" size={28} color={colors.onPrimary} />
      </View>
    </View>
  );
}

export default function OffersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const rideId = useRideStore((s) => s.activeRideId);
  const proposedPrice = useRideStore((s) => s.proposedPrice);
  const setAcceptedOffer = useRideStore((s) => s.setAcceptedOffer);
  const reset = useRideStore((s) => s.reset);
  const { data: offers, isLoading, isError, refetch } = useRideOffers(rideId ?? '');
  const accept = useAcceptOffer();
  const cancel = useCancelRide();

  const confirmCancel = useCallback(async () => {
    const ok = await ask(t('ride.cancelTitle'), t('ride.cancelMessage'), t('ride.cancelRide'), t('common.no'));
    if (!ok || !rideId) return;
    await cancel.mutateAsync({ rideId, reason: 'reasons.passenger.changedMind' });
    reset();
    router.dismissTo(ROUTES.passenger.home);
  }, [t, rideId, cancel, reset, router]);

  // Alerte sonore dès que les premières offres arrivent (une seule fois, même si on revient sur l'écran)
  const offersCount = offers?.length ?? 0;
  useEffect(() => {
    const store = useRideStore.getState();
    if (!offersCount || store.alertsSent.includes('offers')) return;
    store.markAlert('offers');
    void notify({
      kind: 'ride',
      title: t('alerts.offersTitle'),
      body: t('ride.offersCount', { count: offersCount }),
      url: ROUTES.ride.offers,
    });
  }, [offersCount, t]);

  if (!rideId) return <Redirect href={ROUTES.passenger.home} />;

  const onAccept = async (offer: DriverOffer) => {
    await accept.mutateAsync({ rideId, offer });
    // Moment rare et voulu : confirmation tactile de la course réservée.
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAcceptedOffer(offer);
    useRideStore.getState().setStage('tracking');
    router.replace(ROUTES.ride.tracking);
  };

  // Nouveau prix = nouvelle demande : on abandonne discrètement la recherche en cours
  const changePrice = () => {
    void cancel.mutateAsync({ rideId, reason: 'reasons.passenger.changedPrice' });
    setAcceptedOffer(null);
    useRideStore.setState({ activeRideId: null, stage: null, stageStartedAt: null, alertsSent: [] });
    // Retour à l'accueil, panneau ouvert sur le prix (même trajet)
    useUiStore.getState().requestSheet('price');
    router.dismissTo(ROUTES.passenger.home);
  };

  const cheapest = offers?.length ? Math.min(...offers.map((o) => o.price)) : null;

  return (
    <Screen>
      {/* Flèche / glisser ← : la recherche continue en arrière-plan (course « réduite ») */}
      <ScreenHeader title={t('screens.offers')} />

      {isError ? (
        <ErrorView onRetry={refetch} />
      ) : isLoading || !offers?.length ? (
        // Tant qu'aucun chauffeur n'a répondu, la recherche continue (les offres sont relues régulièrement)
        <View style={styles.searching}>
          <SearchingPulse />
          <AppText variant="heading" style={styles.center}>{t('ride.searchingDrivers')}</AppText>
          <View style={styles.priceBox}>
            <AppText variant="label" color="textSecondary" style={styles.center}>{t('ride.yourPriceLabel')}</AppText>
            <AppText variant="display" style={styles.center}>{formatPrice(proposedPrice ?? 0)}</AppText>
          </View>
        </View>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(o) => o.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <AppText variant="label" color="textSecondary">{t('ride.offersCount', { count: offers?.length ?? 0 })}</AppText>
          }
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              acceptLabel={t('ride.accept')}
              onAccept={() => onAccept(item)}
              highlight={offers.length > 1 && item.price === cheapest ? t('ride.bestPrice') : undefined}
            />
          )}
        />
      )}

      <View style={styles.footer}>
        {!isLoading ? (
          <Button label={t('ride.changePrice')} variant="secondary" symbol="tag" onPress={changePrice} />
        ) : null}
        <Button label={t('ride.cancelRide')} variant="ghost" onPress={confirmCancel} loading={cancel.isPending || accept.isPending} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  priceBox: { marginTop: spacing.lg, gap: 2 },
  searching: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  pulseBox: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl },
  pulse: { position: 'absolute', width: 180, height: 180, borderRadius: radius.pill, borderWidth: 1.5 },
  pulseRing: { position: 'absolute', width: 108, height: 108, borderRadius: radius.pill },
  pulseCore: { width: 72, height: 72, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  list: { gap: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  footer: { gap: spacing.xs, paddingVertical: spacing.md },
});
