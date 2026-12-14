import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { AppText } from './AppText';
import { useTheme, radius, spacing } from '@/theme';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** Icône SF Symbols — à privilégier */
  symbol?: IconName;
};

/** Pastille sélectionnable (filtres, choix de date, règles…). */
export function Chip({ label, selected = false, onPress, icon, symbol }: ChipProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={() => {
        if (!selected) void Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.fill,
          borderColor: selected ? colors.primary : colors.fill,
        },
      ]}
    >
      {symbol ? <Icon name={symbol} size={15} color={selected ? colors.onPrimary : colors.textSecondary} weight="semibold" /> : null}
      {icon ? <Ionicons name={icon} size={16} color={selected ? colors.onPrimary : colors.textSecondary} /> : null}
      <AppText variant="label" color={selected ? 'onPrimary' : 'text'} maxFontSizeMultiplier={1.3}>
        {label}
      </AppText>
    </PressableScale>
  );
}

type Option<T extends string> = { value: T; label: string };

/** Rangée de pastilles à choix unique, défilable horizontalement. */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.noGrow} contentContainerStyle={styles.row}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </ScrollView>
  );
}

/** Onglets segmentés (ex. « Courses / Covoiturage »). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!selected) void Haptics.selectionAsync();
              onChange(o.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.segment, selected && { backgroundColor: colors.surfaceElevated }]}
          >
            <AppText variant="label" color={selected ? 'primary' : 'textSecondary'} style={styles.segmentLabel}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  noGrow: { flexGrow: 0, flexShrink: 0 },
  row: { gap: spacing.sm, paddingVertical: spacing.xs, alignItems: 'center' },
  segmented: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  segment: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous' },
  segmentLabel: { fontWeight: '600' },
});
