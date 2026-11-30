import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { ComponentRef } from 'react';
import BottomSheet, { BottomSheetFlatList, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { ErrorView } from '@/components/common/ErrorView';
import { PriceInput } from '@/components/ride/PriceInput';
import { RouteSummary } from '@/components/ride/RouteSummary';
import { useCreateRide, usePlaceSearch, useReverseGeocode } from '@/features/ride';
import { useLocation } from '@/features/location/useLocation';
import { useSettingsStore } from '@/features/settings/settings.store';
import { useDebounce } from '@/hooks/useDebounce';
import { usePlacesStore } from '@/store/places.store';
import { useRideStore } from '@/store/ride.store';
import { ROUTES } from '@/constants/routes';
import { fontSize, layout, radius, spacing, useTheme } from '@/theme';
import type { Coords, Place } from '@/types';
import { formatDistance, formatDuration, formatPrice } from '@/utils/format';
import { distanceKm, estimateMinutes, roadDistanceKm, suggestedPrice } from '@/utils/geo';

/** Étapes du panneau : repos (« Où allez-vous ? ») → recherche → confirmation du trajet. */
export type SheetMode = 'idle' | 'search' | 'confirm';

export type BookingSheetHandle = {
  /** Ouvre directement la recherche (ex. lien « Réserver une course » depuis l'activité) */
  openSearch: () => void;
  /** Rouvre l'étape prix du trajet déjà choisi (ex. « Modifier mon prix » depuis les offres) */
  openConfirm: () => void;
};

type Props = {
  /** Contenu supplémentaire au repos (carte « course en cours », demande de localisation…) */
  idleHeader?: React.ReactNode;
  /** Prévient l'accueil de l'étape et de la hauteur pour afficher le trajet sur la carte */
  onModeChange?: (mode: SheetMode) => void;
  onIndexChange?: (index: number) => void;
  /** Hauteur réelle du panneau replié (mesurée), pour placer le bouton de recentrage au-dessus */
  onCollapsedHeight?: (height: number) => void;
};

/** Hauteur de la poignée du panneau */
const HANDLE_HEIGHT = 24;

const CURRENT_ID = 'current';

/**
 * Champ de saisie du panneau : celui de la bibliothèque sur mobile (le panneau suit le clavier),
 * un champ classique sur le web (celui de la bibliothèque y plante à la perte du focus).
 */
const SheetInput = (Platform.OS === 'web' ? TextInput : BottomSheetTextInput) as typeof TextInput;
const INDEX = { collapsed: 0, half: 1, full: 2 } as const;

/**
 * Réservation sans changer de page (comme Uber / inDrive) :
 * le panneau monte pour la recherche, redescend à mi-hauteur pour confirmer le trajet sur la carte.
 * Basé sur @gorhom/bottom-sheet.
 */
export const BookingSheet = forwardRef<BookingSheetHandle, Props>(function BookingSheet(
  { idleHeader, onModeChange, onIndexChange, onCollapsedHeight },
  ref,
) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const sheetRef = useRef<BottomSheet>(null);
  const destinationRef = useRef<ComponentRef<typeof TextInput>>(null);
  const pickupRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [mode, setModeState] = useState<SheetMode>('idle');
  const [field, setField] = useState<'pickup' | 'destination'>('destination');
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 400);

  const { coords } = useLocation();
  const pickup = useRideStore((s) => s.pickup);
  const destination = useRideStore((s) => s.destination);
  const setPickup = useRideStore((s) => s.setPickup);
  const setDestination = useRideStore((s) => s.setDestination);
  const recent = usePlacesStore((s) => s.recent);
  const addRecent = usePlacesStore((s) => s.addRecent);

  // Hauteur repliée = hauteur réelle du contenu au repos (mesurée), 160 en attendant la mesure
  const [collapsedHeight, setCollapsedHeight] = useState(160);
  const snapPoints = useMemo(() => [collapsedHeight, '55%', '92%'], [collapsedHeight]);

  const setMode = useCallback(
    (next: SheetMode) => {
      setModeState(next);
      onModeChange?.(next);
    },
    [onModeChange],
  );

  // --- Départ par défaut : la position GPS réelle, avec son adresse
  const { data: here } = useReverseGeocode(coords, i18n.language);
  const currentPlace: Place | null = coords
    ? {
        id: CURRENT_ID,
        title: t('ride.currentLocation'),
        address: here ? [here.title, here.address].filter(Boolean).join(', ') : '',
        coords,
      }
    : null;
  useEffect(() => {
    if (!pickup || pickup.id === CURRENT_ID) setPickup(currentPlace);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords?.latitude, coords?.longitude, here?.id]);

  // --- Recherche (autour du départ choisi, sinon de la position GPS)
  const near: Coords | null =
    field === 'destination' && pickup && pickup.id !== CURRENT_ID ? pickup.coords : (coords ?? null);
  const search = usePlaceSearch(debounced, near, i18n.language);
  const typing = debounced.trim().length >= 2;
  const results = typing ? (search.data ?? []) : recent;

  const showConfirm = useCallback(() => {
    Keyboard.dismiss();
    setQuery('');
    setMode('confirm');
    sheetRef.current?.snapToIndex(INDEX.half);
  }, [setMode]);

  const openSearch = useCallback(
    (which: 'pickup' | 'destination' = 'destination') => {
      setField(which);
      setQuery('');
      setMode('search');
      sheetRef.current?.snapToIndex(INDEX.full);
      // Laisse le panneau monter avant d'ouvrir le clavier
      setTimeout(() => (which === 'pickup' ? pickupRef : destinationRef).current?.focus(), 250);
    },
    [setMode],
  );
  useImperativeHandle(
    ref,
    () => ({
      openSearch: () => openSearch('destination'),
      openConfirm: () => {
        const { pickup: p, destination: d } = useRideStore.getState();
        if (p && d) showConfirm();
        else openSearch('destination');
      },
    }),
    [openSearch, showConfirm],
  );

  const close = useCallback(() => {
    Keyboard.dismiss();
    setQuery('');
    setMode('idle');
    sheetRef.current?.snapToIndex(INDEX.collapsed);
  }, [setMode]);


  const select = (place: Place) => {
    if (place.id !== CURRENT_ID) addRecent(place);
    if (field === 'pickup') {
      setPickup(place);
      if (destination) return showConfirm();
      setField('destination');
      setQuery('');
      destinationRef.current?.focus();
      return;
    }
    setDestination(place);
    if (!pickup) {
      // Pas de position GPS : on demande le point de départ
      setField('pickup');
      setQuery('');
      pickupRef.current?.focus();
      return;
    }
    showConfirm();
  };

  /** Raccourci (lieu récent) depuis l'état replié */
  const quickSelect = (place: Place) => {
    addRecent(place);
    setDestination(place);
    if (!pickup) return openSearch('pickup');
    showConfirm();
  };

  // Le panneau glissé tout en bas pendant la recherche = fermeture
  const handleChange = (index: number) => {
    onIndexChange?.(index);
    if (index === INDEX.collapsed && mode !== 'idle') {
      Keyboard.dismiss();
      setQuery('');
      setMode('idle');
    }
  };

  return (
    <BottomSheet
      ref={sheetRef}
      index={INDEX.collapsed}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      onChange={handleChange}
      keyboardBehavior="extend"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backgroundStyle={{ backgroundColor: colors.surfaceElevated }}
      handleIndicatorStyle={{ backgroundColor: colors.border, width: 40 }}
      style={styles.shadow}
    >
      {mode === 'search' ? (
        <SearchContent
          field={field}
          query={query}
          pickup={pickup}
          destination={destination}
          currentPlace={currentPlace}
          typing={typing}
          near={near}
          results={results}
          loading={typing && search.isLoading}
          error={typing && search.isError}
          onRetry={() => void search.refetch()}
          onQuery={setQuery}
          onFocusField={(f) => {
            setField(f);
            setQuery('');
          }}
          onSelect={select}
          onClose={close}
          pickupRef={pickupRef}
          destinationRef={destinationRef}
        />
      ) : mode === 'confirm' && pickup && destination ? (
        <ConfirmContent
          pickup={pickup}
          destination={destination}
          onEdit={() => openSearch('destination')}
          onClose={close}
          onBooked={() => {
            close();
            router.push(ROUTES.ride.offers);
          }}
        />
      ) : (
        <BottomSheetView
          style={styles.idle}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height + HANDLE_HEIGHT);
            if (Math.abs(h - collapsedHeight) > 2) {
              setCollapsedHeight(h);
              onCollapsedHeight?.(h);
            }
          }}
        >
          {idleHeader}
          <Pressable
            onPress={() => openSearch('destination')}
            accessibilityRole="search"
            accessibilityLabel={t('home.whereTo')}
            style={[styles.whereTo, { backgroundColor: colors.surface }]}
          >
            <Ionicons name="search" size={22} color={colors.primary} />
            <AppText variant="subheading">{t('home.whereTo')}</AppText>
          </Pressable>
          {recent.length ? (
            <View style={styles.shortcuts}>
              {recent.slice(0, 3).map((place) => (
                <Pressable
                  key={place.id}
                  onPress={() => quickSelect(place)}
                  accessibilityRole="button"
                  accessibilityLabel={place.title}
                  style={({ pressed }) => [styles.shortcut, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="time-outline" size={18} color={colors.primary} />
                  <AppText variant="caption" numberOfLines={1} style={styles.flex}>
                    {place.title}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </BottomSheetView>
      )}
    </BottomSheet>
  );
});

/* ------------------------------------------------------------------ */
/* Recherche                                                            */
/* ------------------------------------------------------------------ */

type SearchProps = {
  field: 'pickup' | 'destination';
  query: string;
  pickup: Place | null;
  destination: Place | null;
  currentPlace: Place | null;
  typing: boolean;
  near: Coords | null;
  results: Place[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onQuery: (q: string) => void;
  onFocusField: (f: 'pickup' | 'destination') => void;
  onSelect: (place: Place) => void;
  onClose: () => void;
  pickupRef: React.RefObject<ComponentRef<typeof TextInput> | null>;
  destinationRef: React.RefObject<ComponentRef<typeof TextInput> | null>;
};

function SearchContent({ pickupRef, destinationRef, ...props }: SearchProps) {
  const { field, query, pickup, destination, currentPlace, typing, near, results, loading, error } = props;
  const { t } = useTranslation();
  const { colors } = useTheme();

  const fieldStyle = (active: boolean) => [
    styles.field,
    { backgroundColor: colors.surface, borderColor: active ? colors.primary : colors.border },
  ];

  const header = (
    <View style={styles.searchHeader}>
      <View style={styles.searchTitle}>
        <AppText variant="heading" style={styles.flex}>{t('screens.searchDestination')}</AppText>
        <IconButton icon="close" accessibilityLabel={t('common.close')} onPress={props.onClose} />
      </View>
      <View style={fieldStyle(field === 'pickup')}>
        <View style={[styles.dot, { backgroundColor: colors.primary }]} />
        <SheetInput
          ref={pickupRef}
          value={field === 'pickup' ? query : (pickup?.title ?? '')}
          onFocus={() => props.onFocusField('pickup')}
          onChangeText={props.onQuery}
          placeholder={t('ride.pickupPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('ride.pickup')}
          style={[styles.input, { color: colors.text }]}
        />
      </View>
      <View style={fieldStyle(field === 'destination')}>
        <View style={[styles.dot, styles.square, { backgroundColor: colors.text }]} />
        <SheetInput
          ref={destinationRef}
          value={field === 'destination' ? query : ''}
          onFocus={() => props.onFocusField('destination')}
          onChangeText={props.onQuery}
          placeholder={t('ride.searchPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('ride.destination')}
          returnKeyType="search"
          style={[styles.input, { color: colors.text }]}
        />
        {query ? (
          <Pressable onPress={() => props.onQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.clear')}>
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {field === 'pickup' && destination && !pickup ? (
        <AppText variant="label" color="primary">{t('ride.choosePickup', { place: destination.title })}</AppText>
      ) : null}
      {field === 'pickup' && !typing && currentPlace ? (
        <Pressable onPress={() => props.onSelect(currentPlace)} style={styles.row} accessibilityRole="button">
          <View style={[styles.icon, { backgroundColor: colors.surface }]}>
            <Ionicons name="locate" size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="subheading">{t('ride.currentLocation')}</AppText>
            {currentPlace.address ? (
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>{currentPlace.address}</AppText>
            ) : null}
          </View>
        </Pressable>
      ) : null}
      {results.length && !loading && !error ? (
        <AppText variant="label" color="textSecondary">
          {typing ? (near ? t('ride.resultsNearby') : t('ride.results')) : t('ride.recent')}
        </AppText>
      ) : null}
    </View>
  );

  if (loading || error) {
    return (
      <BottomSheetView style={styles.searchBody}>
        {header}
        {loading ? <ListSkeleton count={4} /> : <ErrorView message={t('ride.searchError')} onRetry={props.onRetry} />}
      </BottomSheetView>
    );
  }

  return (
    <BottomSheetFlatList
      data={results}
      keyExtractor={(p: Place) => p.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.searchBody}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <View style={styles.hint}>
          <Ionicons name={typing ? 'location-outline' : 'search'} size={28} color={colors.textSecondary} />
          <AppText color="textSecondary" style={styles.center}>
            {typing ? t('ride.noPlacesHint') : t('ride.searchHint')}
          </AppText>
        </View>
      }
      ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.border }]} />}
      renderItem={({ item }: { item: Place }) => {
        const km = near ? distanceKm(near, item.coords) : null;
        return (
          <Pressable
            onPress={() => props.onSelect(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.address}`}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.icon, { backgroundColor: colors.surface }]}>
              <Ionicons name={typing ? 'location-outline' : 'time-outline'} size={20} color={colors.textSecondary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="subheading" numberOfLines={1}>{item.title}</AppText>
              {item.address ? <AppText variant="caption" color="textSecondary" numberOfLines={1}>{item.address}</AppText> : null}
            </View>
            {km !== null ? <AppText variant="caption" color="textSecondary">{formatDistance(km)}</AppText> : null}
          </Pressable>
        );
      }}
      ListFooterComponent={
        typing && results.length ? (
          <AppText variant="caption" color="textSecondary" style={styles.attribution}>© OpenStreetMap</AppText>
        ) : undefined
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation : prix + paiement + « Trouver un chauffeur »            */
/* ------------------------------------------------------------------ */

type ConfirmProps = {
  pickup: Place;
  destination: Place;
  onEdit: () => void;
  onClose: () => void;
  onBooked: () => void;
};

function ConfirmContent({ pickup, destination, onEdit, onClose, onBooked }: ConfirmProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const payment = useSettingsStore((s) => s.defaultPayment);
  const setPayment = useSettingsStore((s) => s.setDefaultPayment);
  const createRide = useCreateRide();

  const estimate = useMemo(() => {
    const km = roadDistanceKm(pickup.coords, destination.coords);
    return { km, minutes: estimateMinutes(km), price: suggestedPrice(km) };
  }, [pickup, destination]);
  const [price, setPrice] = useState(estimate.price);
  const tooLow = price < estimate.price * 0.8;

  const submit = async () => {
    const ride = await createRide.mutateAsync({ pickup, destination, price });
    const store = useRideStore.getState();
    useRideStore.setState({ alertsSent: [] });
    store.setProposedPrice(price);
    store.setAcceptedOffer(null);
    store.setActiveRideId(ride.id);
    store.setStage('offers');
    onBooked();
  };

  return (
    <BottomSheetView style={styles.confirm}>
      <View style={styles.searchTitle}>
        <AppText variant="heading" style={styles.flex}>{t('screens.setPrice')}</AppText>
        <IconButton icon="close" accessibilityLabel={t('common.close')} onPress={onClose} />
      </View>

      <Card onPress={onEdit} accessibilityLabel={t('ride.editRoute')}>
        <RouteSummary from={pickup.title} to={destination.title} compact />
        <View style={[styles.meta, { borderTopColor: colors.border }]}>
          <AppText variant="caption" color="textSecondary" style={styles.flex}>
            {formatDistance(estimate.km)} · ≈ {formatDuration(estimate.minutes)}
          </AppText>
          <AppText variant="label" color="primary">{t('ride.editRoute')}</AppText>
        </View>
      </Card>

      <View style={styles.priceBlock}>
        <PriceInput value={price} onChange={setPrice} />
        <AppText variant="caption" color={tooLow ? 'warning' : 'textSecondary'} style={styles.center}>
          {tooLow ? t('ride.lowPriceWarning') : t('ride.suggested', { price: formatPrice(estimate.price) })}
        </AppText>
      </View>

      <View style={styles.payments}>
        <Chip icon="cash-outline" label={t('settings.paymentCash')} selected={payment === 'cash'} onPress={() => setPayment('cash')} />
        <Chip icon="card-outline" label={t('settings.paymentCard')} selected={payment === 'card'} onPress={() => setPayment('card')} />
      </View>

      <Button label={t('ride.findDriver')} icon="search" onPress={submit} loading={createRide.isPending} />
    </BottomSheetView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  shadow: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: -4 }, elevation: 12 },
  idle: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.md, gap: spacing.md },
  whereTo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
  },
  shortcuts: { flexDirection: 'row', gap: spacing.sm },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  searchBody: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxl },
  searchHeader: { gap: spacing.sm, paddingBottom: spacing.sm },
  searchTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  square: { borderRadius: 2 },
  input: { flex: 1, fontSize: fontSize.md, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.touchTarget + 16, paddingVertical: spacing.sm },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  separator: { height: StyleSheet.hairlineWidth, marginStart: 52 },
  hint: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  attribution: { textAlign: 'center', marginVertical: spacing.md },
  confirm: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.lg, gap: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  priceBlock: { gap: spacing.xs },
  payments: { flexDirection: 'row', gap: spacing.sm },
});
