import { StyleSheet, View } from 'react-native';
import { radius, useTheme } from '@/theme';

/** Barre d'avancement d'une course (approche du chauffeur, trajet). Bleu « vivant » de la marque. */
export function RideProgress({ progress }: { progress: number }) {
  const { colors } = useTheme();
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <View
      style={[styles.track, { backgroundColor: colors.fill }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
    >
      <View style={[styles.bar, { backgroundColor: colors.brand, width: `${pct}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 4, borderRadius: radius.pill },
});
