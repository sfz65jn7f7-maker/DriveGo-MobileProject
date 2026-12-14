import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { DimensionValue } from 'react-native';
import { duration, useTheme, radius, spacing } from '@/theme';

/** Respiration en opacité seule : reste acceptable avec « Réduire les animations ». */
const breathe = {
  animationName: { from: { opacity: 0.5 }, to: { opacity: 1 } },
  animationDuration: duration.loop / 2,
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
  animationTimingFunction: 'ease-in-out',
} as const;

/** Bloc gris qui « respire » pendant le chargement. */
export function Skeleton({ width = '100%', height = 16, rounded = radius.sm }: { width?: DimensionValue; height?: number; rounded?: number }) {
  const { colors } = useTheme();
  return <Animated.View style={[{ width, height, borderRadius: rounded, backgroundColor: colors.border }, breathe]} />;
}

/** Liste de cartes fantômes : remplace le spinner sur les listes. */
export function ListSkeleton({ count = 3 }: { count?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.list} accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Skeleton width={44} height={44} rounded={radius.pill} />
          <View style={styles.lines}>
            <Skeleton width="70%" />
            <Skeleton width="45%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingTop: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  lines: { flex: 1, gap: spacing.sm },
});
