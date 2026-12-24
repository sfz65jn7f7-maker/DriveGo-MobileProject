import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import { AppModal } from '@/components/ui/AppModal';
import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { Button } from '@/components/ui/Button';
import { ListSkeleton, Skeleton } from '@/components/ui/Skeleton';
import { Screen } from '@/components/common/Screen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { SettingsRow, SettingsSection } from '@/features/settings/components';
import { useSettingsStore } from '@/features/settings/settings.store';
import { useTopUp, useTransactions, useWallet } from '@/features/wallet';
import { layout, radius, spacing, useTheme } from '@/theme';
import type { TransactionType } from '@/types';
import { notify } from '@/utils/dialog';
import { formatDateTime, formatPrice } from '@/utils/format';

const AMOUNTS = [50, 100, 200, 500];
const TX_ICONS: Record<TransactionType, IconName> = {
  ride: 'car',
  carpool: 'person.2',
  topup: 'plus.circle',
  refund: 'arrow.uturn.backward',
  payout: 'banknote',
};

export default function WalletScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const wallet = useWallet();
  const transactions = useTransactions();
  const topUp = useTopUp();
  const payment = useSettingsStore((s) => s.defaultPayment);
  const setPayment = useSettingsStore((s) => s.setDefaultPayment);
  const [modal, setModal] = useState(false);
  const [amount, setAmount] = useState(100);

  const confirmTopUp = async () => {
    await topUp.mutateAsync({ amount, label: t('wallet.topUpLabel') });
    setModal(false);
    notify(t('wallet.topUpDone', { amount: formatPrice(amount) }));
  };

  const refreshing = wallet.isRefetching || transactions.isRefetching;
  const refresh = () => {
    void wallet.refetch();
    void transactions.refetch();
  };

  return (
    <Screen padded={false}>
      <View style={styles.padded}>
        <ScreenHeader title={t('screens.wallet')} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.padded, styles.content]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      >
        {/* Solde en chiffre héros, comme le prix sur l'écran de course */}
        <View style={styles.balance}>
          <AppText variant="label" color="textSecondary">{t('wallet.balance')}</AppText>
          {wallet.data ? (
            <AppText variant="display">{formatPrice(wallet.data.balance)}</AppText>
          ) : (
            <Skeleton width={180} height={50} />
          )}
          <Button label={t('wallet.topUp')} symbol="plus" fullWidth={false} onPress={() => setModal(true)} style={styles.topUp} />
        </View>

        <SettingsSection title={t('settings.defaultPayment')}>
          <SettingsRow icon="banknote" label={t('settings.paymentCash')} selected={payment === 'cash'} onPress={() => setPayment('cash')} />
          <SettingsRow icon="creditcard" label={t('wallet.cardMasked')} selected={payment === 'card'} onPress={() => setPayment('card')} />
        </SettingsSection>

        <AppText variant="label" color="textSecondary" style={styles.section}>{t('wallet.history')}</AppText>
        {transactions.isLoading ? (
          <ListSkeleton count={3} />
        ) : (
          <View style={[styles.group, { backgroundColor: colors.surface }]}>
            {transactions.data?.map((tx, i) => (
              <View key={tx.id}>
                {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
                <View style={styles.tx}>
                <View style={[styles.txIcon, { backgroundColor: colors.fill }]}>
                  <Icon name={TX_ICONS[tx.type]} size={18} color={colors.text} weight="semibold" />
                </View>
                <View style={styles.flex}>
                  <AppText numberOfLines={1}>{tx.label}</AppText>
                  <AppText variant="caption" color="textSecondary">{formatDateTime(tx.createdAt, i18n.language)}</AppText>
                </View>
                <AppText variant="subheading" color={tx.amount > 0 ? 'success' : 'text'} style={styles.amount}>
                  {tx.amount > 0 ? '+' : '−'}{formatPrice(Math.abs(tx.amount))}
                </AppText>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <AppModal
        visible={modal}
        onClose={() => setModal(false)}
        title={t('wallet.topUp')}
        message={t('wallet.topUpHint')}
        actions={[
          { label: topUp.isPending ? t('common.loading') : t('wallet.topUpConfirm', { amount: formatPrice(amount) }), onPress: () => void confirmTopUp() },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setModal(false) },
        ]}
      >
        <View style={styles.amounts}>
          {AMOUNTS.map((a) => (
            <Chip key={a} label={formatPrice(a)} selected={a === amount} onPress={() => setAmount(a)} />
          ))}
        </View>
      </AppModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  padded: { paddingHorizontal: layout.screenPadding },
  content: { paddingBottom: spacing.xxl },
  balance: { gap: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.sm },
  topUp: { marginTop: spacing.lg, alignSelf: 'flex-start', minHeight: 44, borderRadius: radius.pill },
  divider: { height: StyleSheet.hairlineWidth, marginStart: spacing.lg + 40 + spacing.md },
  amount: { fontVariant: ['tabular-nums'] },
  section: { marginTop: spacing.xl, marginBottom: spacing.sm, marginHorizontal: spacing.xs },
  group: { borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' },
  tx: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  txIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  amounts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
});
