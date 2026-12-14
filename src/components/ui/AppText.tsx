import { StyleSheet, Text } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';
import { fontFamilyFor, useTheme, typography } from '@/theme';
import type { Colors, TypographyVariant } from '@/theme';

type Props = TextProps & {
  variant?: TypographyVariant;
  color?: keyof Colors;
};

export function AppText({
  variant = 'body',
  color = 'text',
  style,
  maxFontSizeMultiplier = 1.5,
  ...rest
}: Props) {
  const { colors } = useTheme();
  // La graisse (variante ou surcharge) choisit le fichier de police Geist correspondant.
  const { fontWeight, ...flat }: TextStyle = StyleSheet.flatten([typography[variant] as TextStyle, { color: colors[color] }, style]) ?? {};
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[flat, { fontFamily: flat.fontFamily ?? fontFamilyFor(fontWeight) }]}
      {...rest}
    />
  );
}
