import type { ViewStyle } from 'react-native';

/**
 * Élévations : chaînes `boxShadow` (iOS, Android et web identiques).
 * Plus de shadowColor / shadowOffset / elevation dans l'app.
 */
export const shadows = {
  sm: { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.08)' },
  md: { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)' },
  lg: { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.16)' },
  /** Panneau ancré en bas (bottom sheet) : ombre projetée vers le haut. */
  sheet: { boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.14)' },
} satisfies Record<string, ViewStyle>;
