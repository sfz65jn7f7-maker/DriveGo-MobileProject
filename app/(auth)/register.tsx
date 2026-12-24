import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { PageIntro } from '@/components/common/PageIntro';
import { useRegistrationStore } from '@/features/auth/registration.store';
import { registerSchema } from '@/features/auth/schemas';
import type { RegisterForm } from '@/features/auth/schemas';
import { AuthError, authService } from '@/services/auth.service';
import { ROUTES } from '@/constants/routes';
import { spacing } from '@/theme';

export default function Register() {
  const { t } = useTranslation();
  const router = useRouter();
  const setData = useRegistrationStore((s) => s.setData);

  const { control, handleSubmit, formState } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', phone: '', password: '' },
  });

  const [error, setError] = useState<string | null>(null);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      // Crée le compte (non confirmé) et envoie le code par SMS
      await authService.startRegistration(values);
      setData(values);
      router.push(ROUTES.auth.otp);
    } catch (e) {
      setError(t(e instanceof AuthError && e.code === 'phoneTaken' ? 'auth.errors.phoneTaken' : 'auth.errors.generic'));
    }
  });

  const field = (name: keyof RegisterForm, label: string, extra: object = {}) => (
    <Controller
      control={control}
      name={name}
      render={({ field: f, fieldState }) => (
        <Input
          label={label}
          value={f.value}
          onChangeText={f.onChange}
          onBlur={f.onBlur}
          error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
          {...extra}
        />
      )}
    />
  );

  return (
    <Screen scroll keyboard>
      <ScreenHeader />
      <PageIntro title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')} />

      {field('name', t('auth.fullName'), { leftIcon: 'person', autoCapitalize: 'words' })}
      {field('phone', t('auth.phone'), { leftIcon: 'phone', keyboardType: 'phone-pad', placeholder: t('auth.phonePlaceholder') })}
      {field('password', t('auth.password'), { leftIcon: 'lock', secureTextEntry: true })}

      {error ? (
        <AppText color="danger" style={styles.error} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <View style={styles.flex} />
      <Button label={t('auth.createAccount')} onPress={onSubmit} loading={formState.isSubmitting} style={styles.cta} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  error: { marginBottom: spacing.md },
  cta: { marginVertical: spacing.lg },
});
