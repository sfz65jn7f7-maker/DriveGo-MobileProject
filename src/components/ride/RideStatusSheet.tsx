import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { useTheme, layout, radius, spacing, shadows } from '@/theme';

type Props = { title: string; subtitle?: string; children?: React.ReactNode };

/** Panneau d'état de course en bas de la carte : le titre (ex. « Arrive dans 4 min ») est le héros. */
export function RideStatusSheet({ title, subtitle, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.sheet,
        { backgroundColor: colors.background, paddingBottom: insets.bottom + spacing.md },
        shadows.sheet,
      ]}
    >
      <View style={[styles.handle, { backgroundColor: colors.textSecondary }]} />
      <View style={styles.titles}>
        <AppText variant="heading">{title}</AppText>
        {subtitle ? <AppText variant="label" color="textSecondary" numberOfLines={1}>{subtitle}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.lg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
  },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: radius.pill, opacity: 0.4 },
  titles: { gap: 2 },
});
