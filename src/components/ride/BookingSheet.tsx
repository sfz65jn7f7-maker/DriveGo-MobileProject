import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { ComponentRef } from 'react';
import BottomSheet, { BottomSheetFlatList, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { ErrorView } from '@/components/common/ErrorView';
import { PriceInput } from '@/components/ride/PriceInput';
import { RouteSummary } from '@/components/ride/RouteSummary';
import { useCreateRide, usePlaceSearch, useReverseGeocode } from '@/features/ride';
import { useAuthStore } from '@/features/auth/auth.store';
import { useLocation } from '@/features/location/useLocation';
import { useSettingsStore } from '@/features/settings/settings.store';
import { useDebounce } from '@/hooks/useDebounce';
import { usePlacesStore } from '@/store/places.store';
import { useRideStore } from '@/store/ride.store';
import { ROUTES } from '@/constants/routes';
import { fonts, fontSize, layout, pressScale, radius, shadows, spacing, useTheme } from '@/theme';
import type { Colors } from '@/theme';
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

/** Champ de saisie du panneau : celui de la bibliothèque, pour que le panneau suive le clavier. */
const SheetInput = BottomSheetTextInput as unknown as typeof TextInput;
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
  const userName = useAuthStore((s) => s.user?.name);
  const greeting = userName ? t(greetingKey(new Date().getHours()), { name: userName.split(' ')[0] }) : null;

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

  // Le panneau glissé tout en bas pendant la recherche = fermeture.
  // À l'étape du prix, on peut le descendre pour voir le trajet sur la carte sans rien perdre (✕ pour annuler).
  const handleChange = (index: number) => {
    onIndexChange?.(index);
    if (index === INDEX.collapsed && mode === 'search') {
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
      backgroundStyle={[styles.sheetBackground, { backgroundColor: colors.background }]}
      handleIndicatorStyle={{ backgroundColor: colors.textSecondary, opacity: 0.4, width: 36, height: 5 }}
      style={shadows.sheet}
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
          {greeting ? (
            <AppText variant="heading" numberOfLines={1}>
              {greeting}
            </AppText>
          ) : null}
          <PressableScale
            onPress={() => openSearch('destination')}
            scale={pressScale.card}
            accessibilityRole="search"
            accessibilityLabel={t('home.whereTo')}
            style={[styles.whereTo, { backgroundColor: colors.fill }]}
          >
            <Icon name="magnifyingglass" size={20} color={colors.text} weight="bold" />
            <AppText variant="subheading" style={styles.whereToLabel}>
              {t('home.whereTo')}
            </AppText>
          </PressableScale>
          {recent.length ? (
            <View>
              {recent.slice(0, 2).map((place, i) => (
                <View key={place.id}>
                  {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.border }]} /> : null}
                  <PlaceRow place={place} symbol="clock.fill" onPress={() => quickSelect(place)} />
                </View>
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
    { backgroundColor: colors.fill, borderColor: active ? colors.text : 'transparent' },
  ];

  const header = (
    <View style={styles.searchHeader}>
      <View style={styles.searchTitle}>
        <AppText variant="heading" style={styles.flex}>{t('screens.searchDestination')}</AppText>
        <CloseButton onPress={props.onClose} label={t('common.close')} />
      </View>
      <View style={fieldStyle(field === 'pickup')}>
        <View style={[styles.dot, { backgroundColor: colors.text }]} />
        <SheetInput
          ref={pickupRef}
          value={field === 'pickup' ? query : (pickup?.title ?? '')}
          onFocus={() => props.onFocusField('pickup')}
          onChangeText={props.onQuery}
          placeholder={t('ride.pickupPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('ride.pickup')}
          style={[styles.input, { color: colors.text, fontFamily: fonts.regular }]}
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
          style={[styles.input, { color: colors.text, fontFamily: fonts.regular }]}
        />
        {query ? (
          <Pressable onPress={() => props.onQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.clear')}>
            <Icon name="xmark.circle.fill" size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {field === 'pickup' && destination && !pickup ? (
        <AppText variant="label" color="brand">{t('ride.choosePickup', { place: destination.title })}</AppText>
      ) : null}
      {field === 'pickup' && !typing && currentPlace ? (
        <PlaceRow
          place={{ ...currentPlace, title: t('ride.currentLocation') }}
          symbol="location.fill"
          tint="brand"
          onPress={() => props.onSelect(currentPlace)}
        />
      ) : null}
      {results.length && !loading && !error ? (
        <AppText variant="label" color="textSecondary">
          {typing ? (near ? t('ride.resultsNearby') : t('ride.results')) : t('ride.recent')}
        </AppText>
      ) : null}
    </View>
  );

  // Toujours la même liste (chargement et erreur affichés à l'intérieur) : le champ de saisie de l'en-tête
  // n'est jamais recréé, donc le clavier reste ouvert pendant que les résultats arrivent.
  return (
    <BottomSheetFlatList
      data={loading || error ? [] : results}
      keyExtractor={(p: Place) => p.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.searchBody}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <ListSkeleton count={4} />
        ) : error ? (
          <ErrorView message={t('ride.searchError')} onRetry={props.onRetry} />
        ) : (
          <View style={styles.hint}>
            <Icon name={typing ? 'mappin.slash' : 'magnifyingglass'} size={28} color={colors.textSecondary} />
            <AppText color="textSecondary" style={styles.center}>
              {typing ? t('ride.noPlacesHint') : t('ride.searchHint')}
            </AppText>
          </View>
        )
      }
      ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.border }]} />}
      renderItem={({ item }: { item: Place }) => {
        const km = near ? distanceKm(near, item.coords) : null;
        return (
          <PlaceRow
            place={item}
            symbol={typing ? 'mappin' : 'clock.fill'}
            trailing={km !== null ? formatDistance(km) : undefined}
            onPress={() => props.onSelect(item)}
          />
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
        <CloseButton onPress={onClose} label={t('common.close')} />
      </View>

      {/* Trajet : pas de carte encadrée, juste le rail et une ligne d'infos */}
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={t('ride.editRoute')}
        style={({ pressed }) => [styles.route, { opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={styles.flex}>
          <RouteSummary from={pickup.title} to={destination.title} compact />
        </View>
        <Icon name="pencil" size={16} color={colors.textSecondary} />
      </Pressable>
      <AppText variant="caption" color="textSecondary">
        {formatDistance(estimate.km)} · ≈ {formatDuration(estimate.minutes)}
      </AppText>

      {/* Le prix est le héros de l'écran */}
      <View style={[styles.priceBlock, { borderColor: colors.border }]}>
        <PriceInput value={price} onChange={setPrice} />
        <AppText variant="caption" color={tooLow ? 'warning' : 'textSecondary'} style={styles.center}>
          {tooLow ? t('ride.lowPriceWarning') : t('ride.suggested', { price: formatPrice(estimate.price) })}
        </AppText>
      </View>

      <View style={styles.payments}>
        <Chip symbol="banknote" label={t('settings.paymentCash')} selected={payment === 'cash'} onPress={() => setPayment('cash')} />
        <Chip symbol="creditcard" label={t('settings.paymentCard')} selected={payment === 'card'} onPress={() => setPayment('card')} />
      </View>

      <Button label={t('ride.findDriver')} onPress={submit} loading={createRide.isPending} />
    </BottomSheetView>
  );
}

/* ------------------------------------------------------------------ */
/* Petits éléments partagés du panneau                                  */
/* ------------------------------------------------------------------ */

function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return 'home.greetingMorning';
  if (hour >= 12 && hour < 18) return 'home.greetingAfternoon';
  return 'home.greetingEvening';
}

/** Lieu (récent, résultat, position actuelle) : pastille d'icône, nom, adresse, distance. */
function PlaceRow({
  place,
  symbol,
  tint = 'text',
  trailing,
  onPress,
}: {
  place: Place;
  symbol: IconName;
  tint?: keyof Colors;
  trailing?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={place.address ? `${place.title}, ${place.address}` : place.title}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.icon, { backgroundColor: colors.fill }]}>
        <Icon name={symbol} size={16} color={colors[tint]} weight="semibold" />
      </View>
      <View style={styles.flex}>
        <AppText variant="subheading" numberOfLines={1}>{place.title}</AppText>
        {place.address ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>{place.address}</AppText>
        ) : null}
      </View>
      {trailing ? <AppText variant="caption" color="textSecondary" style={styles.tabular}>{trailing}</AppText> : null}
    </Pressable>
  );
}

/** Bouton de fermeture rond (fond discret), en haut à droite des étapes du panneau. */
function CloseButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.close, { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon name="xmark" size={14} color={colors.text} weight="bold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  sheetBackground: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: 'continuous' },
  idle: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.xs, paddingBottom: spacing.md, gap: spacing.md },
  whereTo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 58,
    paddingHorizontal: spacing.lg + spacing.xs,
    borderRadius: radius.pill,
  },
  whereToLabel: { fontSize: 18 },
  close: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  searchBody: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxl },
  searchHeader: { gap: spacing.sm, paddingBottom: spacing.sm },
  searchTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  square: { borderRadius: radius.xs },
  input: { flex: 1, fontSize: fontSize.md, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.touchTarget + 16, paddingVertical: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  separator: { height: StyleSheet.hairlineWidth, marginStart: 48 },
  hint: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  attribution: { textAlign: 'center', marginVertical: spacing.md },
  confirm: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.lg, gap: spacing.md },
  route: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  priceBlock: {
    gap: spacing.xs,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  payments: { flexDirection: 'row', gap: spacing.sm },
});
