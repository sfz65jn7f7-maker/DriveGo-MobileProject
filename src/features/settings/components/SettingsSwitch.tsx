import { Host, Switch } from '@expo/ui';
import { SettingsRow } from './SettingsRow';
import { useTheme } from '@/theme';

type Props = {
  icon?: React.ComponentProps<typeof SettingsRow>['icon'];
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
};

/** Interrupteur natif (SwiftUI / Compose) à effet immédiat — pas de bouton « Enregistrer ». */
export function SettingsSwitch({ icon, label, value, onValueChange }: Props) {
  const { colors, isDark } = useTheme();
  return (
    <SettingsRow
      icon={icon}
      label={label}
      right={
        <Host matchContents seedColor={colors.primary} colorScheme={isDark ? 'dark' : 'light'}>
          <Switch value={value} onValueChange={onValueChange} testID={`switch-${label}`} />
        </Host>
      }
    />
  );
}
