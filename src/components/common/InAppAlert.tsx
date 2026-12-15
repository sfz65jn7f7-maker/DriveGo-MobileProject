import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInUp, SlideOutUp, useReducedMotion } from 'react-native-reanimated';
import { Icon } from '@/components/ui/Icon';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { useAlertStore } from '@/features/notifications/alert.store';
import { duration, easing, layout, radius, shadows, spacing, useTheme } from '@/theme';

const ICONS = { ride: 'car.fill', request: 'bolt.fill', message: 'ellipsis.bubble.fill' } as const;
const DURATION_MS = 4500;

// Entre et sort par le haut ; sortie ~20 % plus rapide que l'entrée.
const ENTER = SlideInUp.duration(duration.base + 50).easing(easing.out);
const EXIT = SlideOutUp.duration(duration.base).easing(easing.out);
// Mouvement réduit : simple fondu.
const ENTER_REDUCED = FadeIn.duration(duration.base);
const EXIT_REDUCED = FadeOut.duration(duration.base);

/** Bannière qui descend du haut de l'écran (style notification iOS), fermeture auto ou au toucher. */
export function InAppAlert() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const alert = useAlertStore((s) => s.current);
  const hide = useAlertStore((s) => s.hide);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!alert) return;
    const id = setTimeout(hide, DURATION_MS);
    return () => clearTimeout(id);
  }, [alert, hide]);

  if (!alert) return null;

  const tint = alert.kind === 'request' ? colors.accent : colors.primary;
  const onPress = () => {
    hide();
    if (alert.url) router.push(alert.url as never);
  };

  return (
    <Animated.View
      key={alert.id}
      entering={reduced ? ENTER_REDUCED : ENTER}
      exiting={reduced ? EXIT_REDUCED : EXIT}
      pointerEvents="box-none"
      style={[styles.wrapper, { top: insets.top + spacing.sm }]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="alert"
        accessibilityLabel={`${alert.title}. ${alert.body}`}
        style={[styles.card, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, shadows.lg]}
      >
        <View style={[styles.icon, { backgroundColor: `${tint}22` }]}>
          <Icon name={ICONS[alert.kind]} size={20} color={tint} weight="semibold" />
        </View>
        <View style={styles.texts}>
          <AppText variant="subheading" numberOfLines={1}>{alert.title}</AppText>
          <AppText color="textSecondary" numberOfLines={2}>{alert.body}</AppText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', start: layout.screenPadding / 2, end: layout.screenPadding / 2, zIndex: 1000, elevation: 20 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  icon: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1 },
});
