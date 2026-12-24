import { SymbolView } from 'expo-symbols';
import type { SFSymbol, SymbolViewProps } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

export type IconName = SFSymbol;

type Props = {
  name: IconName;
  size?: number;
  color: ColorValue;
  /** Graisse du symbole : l'aligner sur celle du texte voisin */
  weight?: SymbolViewProps['weight'];
  style?: StyleProp<ViewStyle>;
};

/** Icône SF Symbols (iOS natif). Remplace progressivement Ionicons dans toute l'appli. */
export function Icon({ name, size = 22, color, weight = 'medium', style }: Props) {
  return (
    <SymbolView
      name={name}
      size={size}
      tintColor={color}
      weight={weight}
      resizeMode="scaleAspectFit"
      style={[{ width: size, height: size }, style]}
    />
  );
}
