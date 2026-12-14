import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useTranslation } from 'react-i18next';
import { fontSize, fontWeight, spacing } from '@/theme';

/** Mêmes valeurs que le splash natif (app.json › expo-splash-screen, fond noir) : la transition est invisible. */
const BACKGROUND = '#000000';
const LOGO_SIZE = 200;
const TITLE = '#FFFFFF';

/** Durée minimale d'affichage, pour que l'animation ait le temps de se jouer. */
const MIN_DURATION_MS = 2000;

const logo = require('../../../assets/branding/splash-icon.png');

type Props = {
  /** L'app a fini de charger (session, préférences…) */
  ready: boolean;
  /** Appelé à la fin du fondu de sortie : l'écran peut être retiré */
  onFinish: () => void;
};

/**
 * Écran de démarrage animé (splash screen), affiché par-dessus l'app au lancement :
 * logo au centre qui apparaît en zoomant, nom de l'app en fondu, puis disparition
 * en fondu vers l'accueil. Prend le relais du splash natif, qui est masqué dès qu'il est affiché.
 * Fonctionne aussi dans Expo Go (qui n'affiche pas le splash natif de l'app).
 */
export function AnimatedSplash({ ready, onFinish }: Props) {
  const { t } = useTranslation();
  const [anim] = useState(() => ({
    logoScale: new Animated.Value(0.85),
    logoOpacity: new Animated.Value(0),
    titleOpacity: new Animated.Value(0),
    titleY: new Animated.Value(12),
    screen: new Animated.Value(1),
  }));
  const [minElapsed, setMinElapsed] = useState(false);

  // Entrée : logo (zoom + fondu), puis le nom de l'app qui remonte légèrement
  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(anim.logoScale, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
        Animated.timing(anim.logoOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(anim.titleOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(anim.titleY, { toValue: 0, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    ]).start();
    const id = setTimeout(() => setMinElapsed(true), MIN_DURATION_MS);
    return () => clearTimeout(id);
  }, [anim]);

  // Sortie : dès que l'app est prête ET que la durée minimale est passée
  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.parallel([
      Animated.timing(anim.screen, { toValue: 0, duration: 400, useNativeDriver: true }),
      Animated.timing(anim.logoScale, { toValue: 1.15, duration: 400, useNativeDriver: true }),
    ]).start(() => onFinish());
  }, [ready, minElapsed, anim, onFinish]);

  return (
    <Animated.View
      style={[styles.container, { opacity: anim.screen }]}
      // Le splash natif est masqué seulement quand celui-ci est affiché : pas de flash blanc
      onLayout={() => void SplashScreen.hideAsync()}
      accessibilityRole="image"
      accessibilityLabel={t('common.appName')}
    >
      <Animated.View style={{ opacity: anim.logoOpacity, transform: [{ scale: anim.logoScale }] }}>
        <Image source={logo} style={styles.logo} resizeMode="contain" />
      </Animated.View>
      <Animated.Text
        style={[styles.title, { opacity: anim.titleOpacity, transform: [{ translateY: anim.titleY }] }]}
        maxFontSizeMultiplier={1.2}
      >
        {t('common.appName')}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
    elevation: 2000,
  },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  title: {
    marginTop: spacing.lg,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.bold,
    color: TITLE,
    letterSpacing: 0.5,
  },
});
