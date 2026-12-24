import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/Chip';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorView } from '@/components/common/ErrorView';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { useMyBookings } from '@/features/carpool';
import { useRideHistory } from '@/features/ride';
import { ROUTES } from '@/constants/routes';
import { useUiStore } from '@/store/ui.store';
import { radius, spacing, useTheme } from '@/theme';
import { formatDateTime, formatPrice } from '@/utils/format';

type Tab = 'rides' | 'carpool';

export default function ActivityScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('rides');
  const rides = useRideHistory();
  const bookings = useMyBookings();
  const query = tab === 'rides' ? rides : bookings;

  const separator = () => <View style={[styles.divider, { backgroundColor: colors.border }]} />;
  const refresh = <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.primary} />;

  return (
    <Screen edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('screens.activity')} showBack={false} showAvatar />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'rides', label: t('activity.rides') },
          { value: 'carpool', label: t('tabs.carpool') },
        ]}
      />

      {query.isLoading ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorView onRetry={query.refetch} />
      ) : tab === 'rides' ? (
        <FlatList
          data={rides.data}
          keyExtractor={(r) => r.id}
          refreshControl={refresh}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              icon="car"
              title={t('activity.noRides')}
              message={t('activity.noRidesHint')}
              actionLabel={t('activity.bookRide')}
              onAction={() => {
                useUiStore.getState().requestSheet('search');
                router.navigate(ROUTES.passenger.home);
              }}
            />
          }
          ItemSeparatorComponent={separator}
          renderItem={({ item }) => (
            <ActivityRow
              icon="car.fill"
              title={item.destination.title}
              meta={`${formatDateTime(item.createdAt, i18n.language)}${item.driverName ? ` · ${item.driverName}` : ''}`}
              price={formatPrice(item.price)}
              problem={item.status !== 'completed' ? t(`rideStatus.${item.status}`) : undefined}
              onPress={() => router.push(ROUTES.ride.detail(item.id))}
              accessibilityLabel={`${item.pickup.title} → ${item.destination.title}`}
            />
          )}
        />
      ) : (
        <FlatList
          data={bookings.data}
          keyExtractor={(b) => b.id}
          refreshControl={refresh}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              icon="person.2"
              title={t('activity.noCarpool')}
              actionLabel={t('carpoolTab.search')}
              onAction={() => router.push(ROUTES.carpool.search)}
            />
          }
          ItemSeparatorComponent={separator}
          renderItem={({ item }) => (
            <ActivityRow
              icon="person.2.fill"
              title={item.trip.to}
              meta={`${formatDateTime(item.trip.departureAt, i18n.language)} · ${t('carpool.seatsCount', { count: item.seats })}`}
              price={formatPrice(item.trip.pricePerSeat * item.seats)}
              problem={item.status !== 'confirmed' ? t(`carpool.booking.${item.status}`) : undefined}
              onPress={() => router.push(ROUTES.carpool.detail(item.trip.id))}
              accessibilityLabel={`${item.trip.from} → ${item.trip.to}`}
            />
          )}
        />
      )}
    </Screen>
  );
}

type RowProps = {
  icon: IconName;
  title: string;
  meta: string;
  price: string;
  /** Statut affiché en rouge (annulée…) ; rien quand tout s'est bien passé */
  problem?: string;
  onPress: () => void;
  accessibilityLabel: string;
};

/** Ligne d'historique plate (façon Uber) : vignette, destination, date, prix. */
function ActivityRow({ icon, title, meta, price, problem, onPress, accessibilityLabel }: RowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.thumb, { backgroundColor: colors.surface }]}>
        <Icon name={icon} size={22} color={colors.text} weight="semibold" />
      </View>
      <View style={styles.flex}>
        <AppText variant="subheading" numberOfLines={1}>{title}</AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>{meta}</AppText>
        {problem ? <AppText variant="caption" color="danger">{problem}</AppText> : null}
      </View>
      <AppText variant="subheading" style={styles.price}>{price}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingVertical: spacing.md, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  thumb: { width: 52, height: 52, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  price: { fontVariant: ['tabular-nums'] },
  divider: { height: StyleSheet.hairlineWidth, marginStart: 52 + spacing.md },
});
