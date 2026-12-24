import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useTheme } from '@/theme';

const canUseGlass = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

type Props = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Réagit au toucher (boutons) — iOS 26 */
  interactive?: boolean;
};

/**
 * Surface « verre » pour ce qui flotte au-dessus de la carte :
 * Liquid Glass (iOS 26+), sinon flou matériau, sinon fond plein si « Réduire la transparence ».
 */
export function GlassSurface({ children, style, interactive = false }: Props) {
  const { isDark, colors } = useTheme();
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparency);
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => sub.remove();
  }, []);

  if (reduceTransparency) {
    return <View style={[style, { backgroundColor: colors.surfaceElevated }]}>{children}</View>;
  }
  if (canUseGlass) {
    return (
      <GlassView isInteractive={interactive} colorScheme={isDark ? 'dark' : 'light'} style={style}>
        {children}
      </GlassView>
    );
  }
  return (
    <BlurView
      tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
      intensity={90}
      style={[style, styles.clip]}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
