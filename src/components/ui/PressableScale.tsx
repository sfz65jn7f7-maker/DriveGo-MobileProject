import { useState } from 'react';
import { Pressable } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { cssEasing, duration, pressScale } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Échelle pendant l'appui (0.97 boutons, 0.98 cartes) */
  scale?: number;
};

/**
 * Pressable avec retour d'appui physique : léger rétrécissement en 120 ms
 * dès le contact (transition CSS Reanimated, thread UI, pas de valeur partagée).
 */
export function PressableScale({ style, scale = pressScale.button, onPressIn, onPressOut, disabled, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={[
        style,
        {
          transform: [{ scale: pressed && !disabled ? scale : 1 }],
          transitionProperty: 'transform',
          transitionDuration: duration.press,
          transitionTimingFunction: cssEasing.out,
        },
      ]}
    />
  );
}
