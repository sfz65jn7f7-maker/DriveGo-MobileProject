import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { PageIntro } from '@/components/common/PageIntro';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { requestForegroundPermission } from '@/features/location/location.permissions';
import { useSettingsStore } from '@/features/settings/settings.store';
import { ROUTES } from '@/constants/routes';
import { radius, spacing, useTheme } from '@/theme';

export default function Permissions() {
  const { t } = useTranslation();
  const router = useRouter();
  const setOnboardingDone = useSettingsStore((s) => s.setOnboardingDone);
  const [locationOk, setLocationOk] = useState(false);
  const [notifOk, setNotifOk] = useState(false);

  const askLocation = async () => setLocationOk((await requestForegroundPermission()) === 'granted');
  const askNotifications = async () => {
    try {
      const res = await Notifications.requestPermissionsAsync();
      setNotifOk(res.granted);
    } catch {
      setNotifOk(false);
    }
  };
  const finish = () => {
    setOnboardingDone(true);
    router.replace(ROUTES.auth.login);
  };

  return (
    <Screen scroll>
      <ScreenHeader />
      <PageIntro title={t('permissions.title')} subtitle={t('permissions.subtitle')} />

      <View style={styles.list}>
        <PermissionRow
          icon="location.fill"
          title={t('permissions.locationTitle')}
          desc={t('permissions.locationDesc')}
          granted={locationOk}
          allowLabel={t('permissions.allow')}
          onAllow={askLocation}
        />
        <PermissionRow
          icon="bell.fill"
          title={t('permissions.notificationsTitle')}
          desc={t('permissions.notificationsDesc')}
          granted={notifOk}
          allowLabel={t('permissions.allow')}
          onAllow={askNotifications}
        />
      </View>

      <View style={styles.footer}>
        <Button label={t('common.continue')} onPress={finish} />
      </View>
    </Screen>
  );
}

type RowProps = {
  icon: IconName;
  title: string;
  desc: string;
  granted: boolean;
  allowLabel: string;
  onAllow: () => void;
};

/** Une autorisation : icône, explication, et pastille « Autoriser » qui devient une coche. */
function PermissionRow({ icon, title, desc, granted, allowLabel, onAllow }: RowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: colors.fill }]}>
        <Icon name={icon} size={22} color={colors.text} weight="semibold" />
      </View>
      <View style={styles.texts}>
        <AppText variant="subheading">{title}</AppText>
        <AppText variant="caption" color="textSecondary">{desc}</AppText>
      </View>
      {granted ? (
        <View style={[styles.done, { backgroundColor: colors.success }]} accessibilityLabel={title}>
          <Icon name="checkmark" size={16} color={colors.onPrimary} weight="bold" />
        </View>
      ) : (
        <PressableScale
          onPress={onAllow}
          accessibilityRole="button"
          accessibilityLabel={`${allowLabel} : ${title}`}
          style={[styles.allow, { backgroundColor: colors.primary }]}
        >
          <AppText variant="label" color="onPrimary">{allowLabel}</AppText>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 48, height: 48, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
  allow: { minHeight: 36, paddingHorizontal: spacing.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  done: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  footer: { marginTop: 'auto', paddingVertical: spacing.lg },
});
