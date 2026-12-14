import type { ColorValue } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';

/** Icône d'onglet SF Symbols : variante pleine quand l'onglet est actif. */
export const tabSymbol = (active: IconName, inactive: IconName) => {
  function TabSymbol({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon name={focused ? active : inactive} size={24} color={color} weight={focused ? 'semibold' : 'regular'} />;
  }
  return TabSymbol;
};
