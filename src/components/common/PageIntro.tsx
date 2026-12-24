import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { spacing } from '@/theme';

type Props = { title: string; subtitle?: string };

/** Grand titre aligné à gauche + sous-titre : en-tête des écrans d'accueil, connexion, inscription… */
export function PageIntro({ title, subtitle }: Props) {
  return (
    <View style={styles.container}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? <AppText color="textSecondary">{subtitle}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.xl },
});
