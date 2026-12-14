import { StyleSheet } from 'react-native';
import { fonts, useTheme } from '@/theme';

/** Options communes aux barres d'onglets (passager et chauffeur) : barre sombre, monochrome. */
export function useTabScreenOptions() {
  const { colors } = useTheme();
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.text,
    tabBarInactiveTintColor: colors.textSecondary,
    tabBarAllowFontScaling: false, // équivalent de maxFontSizeMultiplier pour les onglets
    tabBarLabelStyle: { fontSize: 11, fontFamily: fonts.medium, letterSpacing: 0.1 },
    tabBarStyle: {
      backgroundColor: colors.background,
      borderTopColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
  };
}
