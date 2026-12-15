import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { PageIntro } from '@/components/common/PageIntro';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { useAuthStore } from '@/features/auth/auth.store';
import { useRegistrationStore } from '@/features/auth/registration.store';
import { authService } from '@/services/auth.service';
import { ROUTES } from '@/constants/routes';
import * as Haptics from 'expo-haptics';
import { pressScale, radius, spacing, useTheme } from '@/theme';
import type { Role } from '@/types';

export default function ChooseRole() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const login = useAuthStore((s) => s.login);
  const { name, phone, password, clear } = useRegistrationStore();
  const [role, setRole] = useState<Role>('passenger');
  const [loading, setLoading] = useState(false);

  const confirm = async () => {
    setLoading(true);
    try {
      const session = await authService.register({ name, phone, password, role });
      await login(session.user, session.token);
      clear();
      router.replace(ROUTES.index);
    } finally {
      setLoading(false);
    }
  };

  // Grande tuile sélectionnable : contour blanc + coche quand elle est choisie
  const option = (value: Role, icon: IconName, title: string, desc: string) => {
    const selected = role === value;
    return (
      <PressableScale
        onPress={() => {
          if (!selected) void Haptics.selectionAsync();
          setRole(value);
        }}
        scale={pressScale.card}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={title}
        style={[styles.option, { backgroundColor: colors.fill, borderColor: selected ? colors.text : 'transparent' }]}
      >
        <View style={[styles.optionIcon, { backgroundColor: selected ? colors.primary : colors.background }]}>
          <Icon name={icon} size={26} color={selected ? colors.onPrimary : colors.text} weight="semibold" />
        </View>
        <View style={styles.optionText}>
          <AppText variant="subheading">{title}</AppText>
          <AppText variant="caption" color="textSecondary">{desc}</AppText>
        </View>
        <View style={[styles.radio, { borderColor: selected ? colors.text : colors.border }]}>
          {selected ? <View style={[styles.radioDot, { backgroundColor: colors.text }]} /> : null}
        </View>
      </PressableScale>
    );
  };

  return (
    <Screen scroll>
      <ScreenHeader />
      <PageIntro title={t('auth.chooseRoleTitle')} subtitle={t('auth.chooseRoleSubtitle')} />

      <View style={styles.options} accessibilityRole="radiogroup">
        {option('passenger', 'figure.wave', t('auth.iAmPassenger'), t('auth.passengerDesc'))}
        {option('driver', 'steeringwheel', t('auth.iAmDriver'), t('auth.driverDesc'))}
      </View>

      <View style={styles.footer}>
        <Button label={t('common.continue')} onPress={confirm} loading={loading} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  optionIcon: { width: 52, height: 52, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  optionText: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  footer: { marginTop: 'auto', paddingVertical: spacing.lg },
});
