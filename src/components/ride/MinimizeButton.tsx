import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/IconButton';
import { layout, spacing } from '@/theme';

/**
 * Flèche ↓ flottante : réduit la course (retour à l'écran précédent / l'accueil) SANS l'annuler.
 * Même effet que le glissement depuis le bord gauche sur iPhone ou le bouton retour Android.
 */
export function MinimizeButton({ fallback }: { fallback: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.box, { top: insets.top + spacing.md }]}>
      <IconButton
        icon="chevron-down"
        variant="floating"
        accessibilityLabel={t('ride.minimize')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback as never))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', start: layout.screenPadding },
});
