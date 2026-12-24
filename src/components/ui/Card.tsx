import { StyleSheet, View } from 'react-native';
import { PressableScale } from './PressableScale';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme, pressScale, radius, spacing, shadows } from '@/theme';

type Props = {
  children: React.ReactNode;
  onPress?: () => void;
  elevated?: boolean;
  selected?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, onPress, elevated = false, selected = false, accessibilityLabel, style }: Props) {
  const { colors } = useTheme();
  const base = [
    styles.card,
    {
      backgroundColor: elevated ? colors.surfaceElevated : colors.surface,
      // Carte pleine sans bordure ; contour uniquement quand elle est sélectionnée
      borderColor: selected ? colors.text : 'transparent',
      borderWidth: 1.5,
    },
    elevated && shadows.md,
    style,
  ];

  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <PressableScale
      onPress={onPress}
      scale={pressScale.card}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={base}
    >
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, borderRadius: radius.lg, borderCurve: 'continuous' },
});
