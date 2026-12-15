import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/common/Screen';
import { SettingsRow, SettingsSection } from '@/features/settings/components';
import { useAuthStore } from '@/features/auth/auth.store';
import { useLogout } from '@/features/auth/useLogout';
import { ROUTES } from '@/constants/routes';
import { layout, pressScale, radius, spacing, useTheme } from '@/theme';

/** Page Profil unique, utilisée par les onglets passager et chauffeur. */
export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  // Même source que la navigation : le rôle ACTIF (et non le rôle d'inscription)
  const activeRole = useAuthStore((s) => s.activeRole);
  const { confirmLogout } = useLogout();
  if (!user) return null;

  const role = activeRole ?? user.role;
  const isDriver = role === 'driver';

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      {/* Identité : grand nom à gauche, photo à droite (façon Uber) */}
      <View style={styles.identity}>
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={2} accessibilityRole="header">
            {user.name}
          </AppText>
          <AppText color="textSecondary">{user.phone}</AppText>
          <View style={styles.badges}>
            <Badge label={t(`roles.${role}`)} tone="neutral" />
            {isDriver && user.driverStatus ? (
              <Badge
                label={t(`driverStatus.${user.driverStatus}`)}
                tone={user.driverStatus === 'approved' ? 'success' : user.driverStatus === 'pending' ? 'warning' : 'danger'}
              />
            ) : null}
          </View>
        </View>
        <Avatar name={user.name} uri={user.avatarUrl} size={72} />
      </View>

      {/* Raccourcis principaux en tuiles */}
      <View style={styles.tiles}>
        <Tile icon="questionmark.circle.fill" label={t('profile.help')} href={ROUTES.help} />
        <Tile icon="wallet.bifold.fill" label={t('profile.wallet')} href={ROUTES.wallet} />
        <Tile icon="bell.fill" label={t('profile.notifications')} href={ROUTES.notifications} />
      </View>

      <SettingsSection>
        <SettingsRow icon="person" label={t('profile.edit')} onPress={() => router.push(ROUTES.settings.editProfile)} />
        {isDriver ? (
          <SettingsRow icon="doc.text" label={t('profile.documents')} onPress={() => router.push(ROUTES.driver.documents)} />
        ) : null}
        <SettingsRow
          icon="car"
          label={isDriver ? t('carpool.myPublished') : t('carpoolTab.myTrips')}
          onPress={() => router.push(ROUTES.carpool.myTrips)}
        />
        <SettingsRow icon="gearshape" label={t('profile.settings')} onPress={() => router.push(ROUTES.settings.index)} />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow icon="rectangle.portrait.and.arrow.right" label={t('common.logout')} destructive onPress={confirmLogout} />
      </SettingsSection>
      <View style={styles.bottom} />
    </Screen>
  );
}

function Tile({ icon, label, href }: { icon: IconName; label: string; href: Href }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={() => router.push(href)}
      scale={pressScale.card}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.tile, { backgroundColor: colors.surface }]}
    >
      <Icon name={icon} size={24} color={colors.text} weight="semibold" />
      <AppText variant="label" numberOfLines={1}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: layout.headerHeight,
    paddingTop: spacing.lg,
  },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
  },
  bottom: { height: spacing.xxl },
});
