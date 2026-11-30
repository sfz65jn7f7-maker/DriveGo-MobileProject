import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { AppModal } from '@/components/ui/AppModal';
import { AppText } from '@/components/ui/AppText';
import { radius, spacing, useTheme } from '@/theme';

type Props = {
  visible: boolean;
  title: string;
  /** Clés i18n des motifs proposés */
  reasons: string[];
  /** Avertissement affiché au-dessus (ex. frais d'annulation) */
  warning?: string;
  confirmLabel: string;
  onConfirm: (reason: string) => void;
  onClose: () => void;
  /** Action secondaire optionnelle (ex. « Arrêter la course ici ») */
  secondary?: { label: string; onPress: (reason: string | null) => void };
};

/** Choix d'un motif (annulation, signalement). Le bouton de confirmation exige un motif. */
export function ReasonModal({ visible, title, reasons, warning, confirmLabel, onConfirm, onClose, secondary }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [reason, setReason] = useState<string | null>(null);

  const close = () => {
    setReason(null);
    onClose();
  };

  return (
    <AppModal
      visible={visible}
      onClose={close}
      title={title}
      actions={[
        {
          label: reason ? confirmLabel : t('reasons.choose'),
          variant: reason ? 'danger' : 'secondary',
          onPress: () => {
            if (!reason) return;
            onConfirm(reason);
            setReason(null);
          },
        },
        ...(secondary ? [{ label: secondary.label, variant: 'secondary' as const, onPress: () => secondary.onPress(reason) }] : []),
        { label: t('common.back'), variant: 'ghost' as const, onPress: close },
      ]}
    >
      {warning ? (
        <View style={[styles.warning, { backgroundColor: `${colors.warning}1F` }]}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
          <AppText variant="caption" style={styles.flex}>{warning}</AppText>
        </View>
      ) : null}
      <View style={styles.list} accessibilityRole="radiogroup">
        {reasons.map((key) => {
          const selected = key === reason;
          return (
            <Pressable
              key={key}
              onPress={() => setReason(key)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.item,
                { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? `${colors.primary}14` : 'transparent' },
              ]}
            >
              <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={selected ? colors.primary : colors.textSecondary} />
              <AppText style={styles.flex}>{t(key)}</AppText>
            </Pressable>
          );
        })}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, marginTop: spacing.md },
  list: { gap: spacing.sm, marginTop: spacing.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1 },
});
