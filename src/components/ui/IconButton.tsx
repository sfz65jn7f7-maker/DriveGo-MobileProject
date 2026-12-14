import { Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { useTheme, layout } from '@/theme';
import type { Colors } from '@/theme';

type Props = {
  /** Ancienne icône Ionicons (en cours de migration vers `symbol`) */
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** Icône SF Symbols — à privilégier */
  symbol?: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  /**
   * "floating" : bouton rond en verre par-dessus la carte ;
   * "filled" : bouton rond plein, posé dans un panneau (appeler, écrire…)
   */
  variant?: 'plain' | 'floating' | 'filled';
  size?: number;
  color?: keyof Colors;
  style?: StyleProp<ViewStyle>;
};

/** Zone tactile de 44×44 minimum, même si l'icône est plus petite. */
export function IconButton({
  icon,
  symbol,
  onPress,
  accessibilityLabel,
  variant = 'plain',
  size,
  color = 'text',
  style,
}: Props) {
  const { colors } = useTheme();
  const glyph = symbol ? (
    <Icon name={symbol} size={size ?? 20} color={colors[color]} weight="semibold" />
  ) : icon ? (
    <Ionicons name={icon} size={size ?? 24} color={colors[color]} />
  ) : null;

  if (variant === 'filled') {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.floating, { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 }, style]}
      >
        {glyph}
      </Pressable>
    );
  }

  if (variant === 'floating') {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }, style]}
      >
        <GlassSurface interactive style={styles.floating}>
          {glyph}
        </GlassSurface>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.touch, { opacity: pressed ? 0.6 : 1 }, style]}
    >
      <View>{glyph}</View>
    </Pressable>
  );
}

const FLOATING = 48;

const styles = StyleSheet.create({
  touch: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floating: {
    width: FLOATING,
    height: FLOATING,
    borderRadius: FLOATING / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
