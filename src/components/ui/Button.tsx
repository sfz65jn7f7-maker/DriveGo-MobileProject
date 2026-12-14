import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme, radius, spacing } from '@/theme';
import type { Colors } from '@/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** Icône SF Symbols — à privilégier */
  symbol?: IconName;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  symbol,
  fullWidth = true,
  accessibilityLabel,
  style,
}: Props) {
  const { colors } = useTheme();
  const palette: Record<Variant, { bg: string; fg: keyof Colors; border: string }> = {
    primary: { bg: colors.primary, fg: 'onPrimary', border: colors.primary },
    secondary: { bg: colors.fill, fg: 'text', border: colors.fill },
    ghost: { bg: 'transparent', fg: 'text', border: 'transparent' },
    danger: { bg: colors.danger, fg: 'onDanger', border: colors.danger },
  };
  const p = palette[variant];
  const isDisabled = disabled || loading;

  return (
    <PressableScale
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.base,
        { backgroundColor: p.bg, borderColor: p.border, opacity: isDisabled ? 0.5 : 1 },
        fullWidth && styles.full,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[p.fg]} />
      ) : (
        <View style={styles.content}>
          {symbol ? <Icon name={symbol} size={18} color={colors[p.fg]} weight="semibold" /> : null}
          {icon ? <Ionicons name={icon} size={20} color={colors[p.fg]} /> : null}
          <AppText
            variant="button"
            color={p.fg}
            maxFontSizeMultiplier={1.3}
          >
            {label}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
