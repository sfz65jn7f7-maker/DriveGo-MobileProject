import { forwardRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { I18nManager, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { AppText } from './AppText';
import { useTheme, radius, spacing, fontSize, fonts } from '@/theme';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  leftIcon?: IconName;
};

export const Input = forwardRef<ComponentRef<typeof TextInput>, Props>(
  function Input(
    { label, error, leftIcon, secureTextEntry, style, onFocus, onBlur, ...rest }, 
    ref,
  ) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);

  // Champ plein (comme l'accueil) : bordure visible seulement au focus ou en cas d'erreur
  const borderColor = error ? colors.danger : focused ? colors.text : 'transparent';

  return (
    <View style={styles.wrapper}>
      {label ? (
        <AppText variant="label" color="textSecondary" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View style={[styles.field, { backgroundColor: colors.fill, borderColor }]}>
        {leftIcon ? <Icon name={leftIcon} size={18} color={colors.textSecondary} weight="semibold" /> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={hidden}
          maxFontSizeMultiplier={1.5}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: colors.text, textAlign: I18nManager.isRTL ? 'right' : 'left' },
            style,
          ]}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'}
          >
            <Icon name={hidden ? 'eye' : 'eye.slash'} size={18} color={colors.textSecondary} weight="semibold" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color="danger" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: { alignSelf: 'stretch', marginBottom: spacing.lg },
  label: { marginBottom: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  input: { flex: 1, fontSize: fontSize.md, fontFamily: fonts.regular, paddingVertical: spacing.md },
  error: { marginTop: spacing.xs },
});
