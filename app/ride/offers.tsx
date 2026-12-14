import { useCallback, useEffect } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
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
const pulseScale = { ...pulseLoop, animationName: { from: { transform: [{ scale: 0.6 }] }, to: { transform: [{ scale: 1 }] } } };
const pulseFade = { ...pulseLoop, animationName: { from: { opacity: 0.4 }, to: { opacity: 1 } } };

/** Cercle qui pulse pendant la recherche de chauffeurs. */
function SearchingPulse() {
  const { colors } = useTheme();
  // Mouvement réduit : la pulsation devient un simple fondu.
  const reduced = useReducedMotion();
  return (
    <View style={styles.pulseBox}>
      <Animated.View style={[styles.pulse, { backgroundColor: `${colors.primary}33` }, reduced ? pulseFade : pulseScale]} />
      <View style={[styles.pulseCore, { backgroundColor: colors.primary }]}>
        <Ionicons name="car-sport" size={28} color={colors.onPrimary} />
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
          <AppText variant="subheading">{t('ride.searchingDrivers')}</AppText>
          <AppText color="textSecondary" style={styles.center}>
            {t('ride.yourPrice', { price: formatPrice(proposedPrice ?? 0) })}
          </AppText>
        </View>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(o) => o.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <AppText color="textSecondary">{t('ride.offersCount', { count: offers?.length ?? 0 })}</AppText>
          }
          renderItem={({ item }) => (
            <View style={styles.item}>
              {item.price === cheapest ? <Badge label={t('ride.bestPrice')} tone="success" /> : null}
              <OfferCard offer={item} acceptLabel={t('ride.accept')} onAccept={() => onAccept(item)} />
            </View>
          )}
        />
      )}

      <View style={styles.footer}>
        {!isLoading ? (
          <Button label={t('ride.changePrice')} variant="secondary" icon="pricetag-outline" onPress={changePrice} />
        ) : null}
        <Button label={t('ride.cancelRide')} variant="ghost" onPress={confirmCancel} loading={cancel.isPending || accept.isPending} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  searching: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  pulseBox: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  pulse: { position: 'absolute', width: 140, height: 140, borderRadius: radius.pill },
  pulseCore: { width: 64, height: 64, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  list: { gap: spacing.md, paddingBottom: spacing.lg },
  item: { gap: spacing.xs },
  footer: { gap: spacing.xs, paddingVertical: spacing.md },
});
