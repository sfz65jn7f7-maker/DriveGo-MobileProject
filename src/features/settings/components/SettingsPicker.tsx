import { Host, Picker } from '@expo/ui';
import type { PickerItemValue } from '@expo/ui';
import { SettingsRow } from './SettingsRow';
import { useTheme } from '@/theme';

type Option<T extends PickerItemValue> = { value: T; label: string };

type Props<T extends PickerItemValue> = {
  icon?: React.ComponentProps<typeof SettingsRow>['icon'];
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
};

/** Ligne de réglage avec menu déroulant natif (remplace le « toucher pour faire défiler »). */
export function SettingsPicker<T extends PickerItemValue>({ icon, label, value, options, onChange }: Props<T>) {
  const { colors, isDark } = useTheme();
  return (
    <SettingsRow
      icon={icon}
      label={label}
      right={
        <Host matchContents seedColor={colors.primary} colorScheme={isDark ? 'dark' : 'light'}>
          <Picker selectedValue={value} onValueChange={onChange} accessibilityLabel={label}>
            {options.map((o) => (
              <Picker.Item key={String(o.value)} label={o.label} value={o.value} />
            ))}
          </Picker>
        </Host>
      }
    />
  );
}
