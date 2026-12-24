import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { CodeInput } from '@/components/form/CodeInput';
import { PageIntro } from '@/components/common/PageIntro';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { useRegistrationStore } from '@/features/auth/registration.store';
import { authService } from '@/services/auth.service';
import { ROUTES } from '@/constants/routes';
import { spacing } from '@/theme';

export default function Otp() {
  const { t } = useTranslation();
  const router = useRouter();
  const phone = useRegistrationStore((s) => s.phone);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const verify = async () => {
    setLoading(true);
    const ok = await authService.verifyOtp(phone, code);
    setLoading(false);
    if (ok) router.push(ROUTES.auth.chooseRole);
    else setError(t('auth.errors.invalidOtp'));
  };

  return (
    <Screen scroll keyboard>
      <ScreenHeader />
      <PageIntro title={t('auth.otpTitle')} subtitle={t('auth.otpSubtitle', { phone })} />
      <CodeInput
        accessibilityLabel={t('auth.otpCode')}
        value={code}
        onChangeText={(v) => {
          setCode(v);
          setError(undefined);
        }}
        error={error}
      />
      <Button
        label={t('auth.resend')}
        variant="secondary"
        fullWidth={false}
        style={styles.resend}
        onPress={() => void authService.resendRegistrationCode(phone).catch(() => setError(t('auth.errors.generic')))}
      />
      <View style={styles.flex} />
      <Button label={t('auth.verify')} onPress={verify} loading={loading} disabled={code.length < 6} style={styles.cta} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  resend: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: spacing.lg },
  cta: { marginVertical: spacing.lg },
});
