import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/AppText';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorView } from '@/components/common/ErrorView';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { useMarkAllRead, useMarkRead, useNotifications } from '@/features/notifications';
import { radius, spacing, useTheme } from '@/theme';
import type { AppNotification } from '@/types';
import { isSameDay } from '@/utils/date';
import { formatDateTime } from '@/utils/format';

const ICONS: Record<AppNotification['type'], IconName> = {
  ride: 'car',
  carpool: 'person.2',
  promo: 'tag',
  system: 'info.circle',
};

/** Libellé relatif : « il y a 5 min », « il y a 3 h », sinon la date. */
function useRelative() {
  const { t, i18n } = useTranslation();
  return (iso: string) => {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (minutes < 1) return t('notifications.now');
    if (minutes < 60) return t('notifications.minutesAgo', { count: minutes });
    if (isSameDay(new Date(iso), new Date())) return t('notifications.hoursAgo', { count: Math.round(minutes / 60) });
    return formatDateTime(iso, i18n.language);
  };
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const relative = useRelative();
  const { data, isLoading, isError, refetch, isRefetching } = useNotifications();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const hasUnread = data?.some((n) => !n.read);

  return (
    <Screen>
      <ScreenHeader
        title={t('screens.notifications')}
        right={
          hasUnread ? (
            <Pressable onPress={() => markAll.mutate()} hitSlop={12} accessibilityRole="button">
              <AppText variant="label">{t('notifications.markAll')}</AppText>
            </Pressable>
          ) : undefined
        }
      />
      {isLoading ? (
        <ListSkeleton count={4} />
      ) : isError ? (
        <ErrorView onRetry={refetch} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(n) => n.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
          ListEmptyComponent={<EmptyState icon="bell.slash" title={t('notifications.empty')} />}
          ItemSeparatorComponent={() => <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          renderItem={({ item }) => (
            // Ligne plate (style Notifications iOS) : non lue = titre en gras + pastille bleue
            <Pressable
              onPress={() => !item.read && markRead.mutate(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${item.read ? '' : t('notifications.unread') + ', '}${item.title}. ${item.body}`}
              style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}
            >
              <View style={[styles.icon, { backgroundColor: colors.fill }]}>
                <Icon name={ICONS[item.type]} size={18} color={colors.text} weight="semibold" />
              </View>
              <View style={styles.flex}>
                <View style={styles.head}>
                  <AppText variant={item.read ? 'body' : 'subheading'} style={styles.flex} numberOfLines={1}>
                    {item.title}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">{relative(item.createdAt)}</AppText>
                </View>
                <AppText variant="caption" color="textSecondary" numberOfLines={3}>{item.body}</AppText>
              </View>
              <View style={[styles.dot, { backgroundColor: item.read ? 'transparent' : colors.brand }]} />
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingVertical: spacing.sm, flexGrow: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  icon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: 2 },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  divider: { height: StyleSheet.hairlineWidth, marginStart: 40 + spacing.md },
});
