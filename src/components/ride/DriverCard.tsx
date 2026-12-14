import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { useTheme, radius, spacing } from '@/theme';
import type { DriverSummary } from '@/types';

/**
 * Chauffeur + véhicule. La plaque est l'info la plus grosse : c'est ce que le passager
 * cherche des yeux sur le trottoir pour reconnaître la voiture.
 */
export function DriverCard({ driver, right }: { driver: DriverSummary; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const { vehicle } = driver;
  return (
    <View style={styles.row}>
      <View>
        <Avatar name={driver.name} uri={driver.avatarUrl} size={56} />
        <View style={[styles.rating, { backgroundColor: colors.fill, borderColor: colors.background }]}>
          <Icon name="star.fill" size={10} color={colors.accent} />
          <AppText variant="micro" style={styles.tabular}>{driver.rating.toFixed(1)}</AppText>
        </View>
      </View>
      <View style={styles.info}>
        {vehicle.plate ? (
          <AppText variant="heading" numberOfLines={1} style={styles.plate} selectable>
            {vehicle.plate}
          </AppText>
        ) : null}
        <AppText variant="label" numberOfLines={1}>
          {vehicle.brand} {vehicle.model} · {vehicle.color}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {driver.name}
        </AppText>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, gap: 2 },
  plate: { letterSpacing: 1, fontVariant: ['tabular-nums'] },
  tabular: { fontVariant: ['tabular-nums'] },
  rating: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 2,
  },
});
