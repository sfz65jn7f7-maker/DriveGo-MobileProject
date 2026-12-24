import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useTheme, radius, spacing } from '@/theme';
import { formatDistance, formatDuration, formatPrice } from '@/utils/format';
import type { DriverOffer } from '@/types';

type Props = {
  offer: DriverOffer;
  acceptLabel: string;
  onAccept: () => void;
  /** Libellé mis en avant (ex. « Meilleur prix ») */
  highlight?: string;
};

/** Offre d'un chauffeur : le prix et le délai d'arrivée d'abord, le chauffeur ensuite. */
export function OfferCard({ offer, acceptLabel, onAccept, highlight }: Props) {
  const { colors } = useTheme();
  const { driver } = offer;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: highlight ? colors.text : 'transparent' }]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <AppText variant="title" style={styles.tabular}>{formatPrice(offer.price)}</AppText>
          <AppText variant="label" color="textSecondary" style={styles.tabular}>
            {formatDuration(offer.etaMinutes)} · {formatDistance(offer.distanceKm)}
          </AppText>
        </View>
        {highlight ? (
          <View style={[styles.highlight, { backgroundColor: colors.primary }]}>
            <AppText variant="caption" color="onPrimary" style={styles.highlightText}>{highlight}</AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.driver}>
        <Avatar name={driver.name} uri={driver.avatarUrl} size={40} />
        <View style={styles.flex}>
          <AppText variant="subheading" numberOfLines={1}>{driver.name}</AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {driver.vehicle.brand} {driver.vehicle.model} · {driver.vehicle.color}
          </AppText>
        </View>
        <View style={styles.rating}>
          <Icon name="star.fill" size={12} color={colors.accent} />
          <AppText variant="label" style={styles.tabular}>{driver.rating.toFixed(1)}</AppText>
        </View>
      </View>

      <Button label={acceptLabel} onPress={onAccept} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg, padding: spacing.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1.5 },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  tabular: { fontVariant: ['tabular-nums'] },
  highlight: { paddingHorizontal: spacing.sm + 2, paddingVertical: 4, borderRadius: radius.pill },
  highlightText: { fontWeight: '600' },
  driver: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
