import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/common/Screen';
import { PageIntro } from '@/components/common/PageIntro';
import { Logo } from '@/components/brand/Logo';
import { useAuthStore } from '@/features/auth/auth.store';
import { loginSchema } from '@/features/auth/schemas';
import type { LoginForm } from '@/features/auth/schemas';
import { AuthError, authService } from '@/services/auth.service';
import { ROUTES } from '@/constants/routes';
import { layout, spacing, useTheme } from '@/theme';

export default function Login() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const login = useAuthStore((s) => s.login);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });

  const open = async (promise: Promise<{ user: Parameters<typeof login>[0]; token: string }>) => {
    setLoading(true);
    setError(null);
    try {
      const session = await promise;
      await login(session.user, session.token);
      router.replace(ROUTES.index);
    } catch (e) {
      setError(t(e instanceof AuthError && e.code === 'invalidCredentials' ? 'auth.errors.invalidCredentials' : 'auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = handleSubmit((values) => open(authService.login(values.phone, values.password)));

  return (
    <Screen scroll keyboard>
      <View style={styles.top}>
        <Logo size={32} />
        <AppText variant="subheading">{t('common.appName')}</AppText>
      </View>

      <PageIntro title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')} />

      <Controller
        control={control}
        name="phone"
        render={({ field, fieldState }) => (
          <Input
            label={t('auth.phone')}
            leftIcon="phone"
            keyboardType="phone-pad"
            placeholder={t('auth.phonePlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <Input
            label={t('auth.password')}
            leftIcon="lock"
            secureTextEntry
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
          />
        )}
      />

      <Pressable
        onPress={() => router.push(ROUTES.auth.forgotPassword)}
        hitSlop={12}
        accessibilityRole="link"
        style={styles.forgot}
      >
        <AppText variant="label">{t('auth.forgotPassword')}</AppText>
      </Pressable>

      {error ? (
        <AppText color="danger" style={styles.error} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      <View style={styles.flex} />
      <Button label={t('auth.loginButton')} onPress={onSubmit} loading={loading || formState.isSubmitting} />

      <Pressable
        onPress={() => router.push(ROUTES.auth.register)}
        accessibilityRole="link"
        style={styles.register}
      >
        <AppText color="textSecondary">
          {t('auth.noAccount')} <AppText variant="label">{t('auth.registerLink')}</AppText>
        </AppText>
      </Pressable>

      {__DEV__ ? (
        <View style={[styles.dev, { borderTopColor: colors.border }]}>
          <AppText variant="caption" color="textSecondary">{t('auth.devLogin')}</AppText>
          <View style={styles.devRow}>
            <Chip label={t('auth.devPassenger')} symbol="person.fill" onPress={() => open(authService.loginAs('u_passenger_1'))} />
            <Chip label={t('auth.devDriver')} symbol="car.fill" onPress={() => open(authService.loginAs('u_driver_1'))} />
            <Chip label={t('auth.devDriverPending')} symbol="hourglass" onPress={() => open(authService.loginAs('u_driver_2'))} />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minHeight: spacing.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.headerHeight },
  error: { marginTop: spacing.lg },
  forgot: { alignSelf: 'flex-start', marginTop: -spacing.xs },
  register: { alignItems: 'center', paddingVertical: spacing.lg },
  dev: { gap: spacing.sm, paddingTop: spacing.lg, paddingBottom: spacing.xl, borderTopWidth: StyleSheet.hairlineWidth },
  devRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
