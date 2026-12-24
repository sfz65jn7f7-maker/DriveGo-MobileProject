import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { radius, spacing, useTheme } from '@/theme';
import { formatPrice } from '@/utils/format';

type Props = { value: number; onChange: (value: number) => void; step?: number; min?: number };

/** Saisie du prix proposé (style inDrive) : le montant en grand, boutons ronds − / +. */
export function PriceInput({ value, onChange, step = 5, min = 10 }: Props) {
  const atMin = value - step < min;
  return (
    <View style={styles.row}>
      <StepButton
        symbol="minus"
        label="−"
        disabled={atMin}
        onPress={() => onChange(Math.max(min, value - step))}
      />
      <AppText variant="display" style={styles.value} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
        {formatPrice(value)}
      </AppText>
      <StepButton symbol="plus" label="+" onPress={() => onChange(value + step)} />
    </View>
  );
}

function StepButton({ symbol, label, onPress, disabled = false }: { symbol: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: colors.fill, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name={symbol} size={18} color={colors.text} weight="bold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  value: { flex: 1, textAlign: 'center' },
  step: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
