import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { radius, spacing, useTheme } from '@/theme';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  length?: number;
  error?: string;
  accessibilityLabel?: string;
  autoFocus?: boolean;
};

/**
 * Code à usage unique (SMS) : une case par chiffre, comme sur iOS.
 * Un vrai TextInput invisible reçoit la saisie : l'auto-remplissage du code SMS d'iOS fonctionne.
 */
export function CodeInput({ value, onChangeText, length = 6, error, accessibilityLabel, autoFocus = true }: Props) {
  const { colors } = useTheme();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Pressable onPress={() => ref.current?.focus()} style={styles.row} accessible={false}>
        {Array.from({ length }, (_, i) => {
          const active = focused && i === Math.min(value.length, length - 1);
          const borderColor = error ? colors.danger : active ? colors.text : 'transparent';
          return (
            <View key={i} style={[styles.cell, { backgroundColor: colors.fill, borderColor }]}>
              <AppText variant="heading">{value[i] ?? ''}</AppText>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChangeText(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={accessibilityLabel}
        caretHidden
        style={styles.hidden}
      />
      {error ? (
        <AppText variant="caption" color="danger" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.xl },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: {
    flex: 1,
    aspectRatio: 0.85,
    maxHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  error: { marginTop: spacing.sm },
});
