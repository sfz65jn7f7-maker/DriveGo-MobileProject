import { Easing, cubicBezier } from 'react-native-reanimated';
import type { WithSpringConfig } from 'react-native-reanimated';

/** Durées partagées (ms) pour que toutes les animations de l'app se ressemblent. */
export const duration = {
  /** Retour d'appui */
  press: 120,
  /** Bascule, pastille, petit changement d'état */
  fast: 180,
  /** Entrée / sortie d'un élément (bannière, carte) */
  base: 250,
  /** Boucles lentes (squelette, pulsation) */
  loop: 1400,
} as const;

/** Courbes : jamais d'ease-in sur l'UI. */
export const easing = {
  /** Entrées / sorties */
  out: Easing.bezier(0.23, 1, 0.32, 1),
  /** Déplacement à l'écran */
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** Courbe des panneaux iOS */
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
} as const;

/**
 * Mêmes courbes pour les transitions / animations CSS de Reanimated.
 * Sur mobile, Reanimated refuse la chaîne "cubic-bezier(...)" : il faut son helper cubicBezier().
 */
export const cssEasing = {
  out: cubicBezier(0.23, 1, 0.32, 1),
  inOut: cubicBezier(0.77, 0, 0.175, 1),
} as const;

/** Ressorts (paramètres « designer » : durée perçue + amortissement). */
export const springs = {
  /** Retour au repos, sans dépassement */
  settle: { duration: 400, dampingRatio: 1 },
  /** Panneau / tiroir après un geste */
  sheet: { duration: 300, dampingRatio: 0.8 },
} satisfies Record<string, WithSpringConfig>;

/** Échelle des éléments touchables pendant l'appui. */
export const pressScale = { button: 0.97, card: 0.98 } as const;
