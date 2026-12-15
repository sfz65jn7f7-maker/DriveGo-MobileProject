import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { ROUTES } from '@/constants/routes';
import { pressScale, radius, spacing, useTheme } from '@/theme';

const POPULAR = [
  { from: 'Casablanca', to: 'Rabat' },
  { from: 'Casablanca', to: 'Marrakech' },
  { from: 'Tanger', to: 'Casablanca' },
];

/** Entrée du covoiturage côté passager : champ de recherche (comme l'accueil), raccourcis, trajets populaires. */
export default function CarpoolTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('tabs.carpool')} showBack={false} showAvatar />

      <PressableScale
        onPress={() => router.push(ROUTES.carpool.search)}
        scale={pressScale.card}
        accessibilityRole="search"
        accessibilityLabel={t('carpoolTab.search')}
        style={[styles.search, { backgroundColor: colors.fill }]}
      >
        <Icon name="magnifyingglass" size={20} color={colors.text} weight="bold" />
        <AppText variant="subheading">{t('carpoolTab.search')}</AppText>
      </PressableScale>

      <View style={styles.tiles}>
        <Tile icon="bookmark.fill" label={t('carpoolTab.myTrips')} onPress={() => router.push(ROUTES.carpool.myTrips)} />
        <Tile icon="plus.circle.fill" label={t('carpoolTab.publish')} onPress={() => router.push(ROUTES.carpool.publish)} />
      </View>

      <AppText variant="subheading" style={styles.section}>{t('carpool.popular')}</AppText>
      {POPULAR.map((p, i) => (
        <View key={`${p.from}-${p.to}`}>
          {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
          <Pressable
            onPress={() =>
              router.push({ pathname: ROUTES.carpool.results, params: { from: p.from, to: p.to, date: '', seats: '1' } })
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.route, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.routeIcon, { backgroundColor: colors.fill }]}>
              <Icon name="arrow.triangle.swap" size={16} color={colors.text} weight="semibold" />
            </View>
            <AppText style={styles.flex}>
              {p.from} → {p.to}
            </AppText>
            <Icon name="chevron.forward" size={14} color={colors.textSecondary} weight="semibold" />
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}

function Tile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      scale={pressScale.card}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.tile, { backgroundColor: colors.surface }]}
    >
      <Icon name={icon} size={24} color={colors.text} weight="semibold" />
      <AppText variant="label" numberOfLines={2}>{label}</AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    marginTop: spacing.sm,
  },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  tile: { flex: 1, gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderCurve: 'continuous' },
  section: { marginTop: spacing.xxl, marginBottom: spacing.sm },
  route: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  routeIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth, marginStart: 36 + spacing.md },
});
