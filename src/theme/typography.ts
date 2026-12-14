import type { TextStyle } from 'react-native';

/**
 * Police de l'app : Geist (une police par graisse, chargée dans app/_layout.tsx).
 * Sur iOS, une graisse doit passer par le nom de famille, sinon le système la simule.
 * AppText convertit automatiquement `fontWeight` en famille via fontFamilyFor().
 */
export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

export function fontFamilyFor(weight: TextStyle['fontWeight']): string {
  switch (String(weight ?? '400')) {
    case '500':
    case 'medium':
      return fonts.medium;
    case '600':
    case 'semibold':
      return fonts.semibold;
    case '700':
    case '800':
    case '900':
    case 'bold':
    case 'heavy':
    case 'black':
      return fonts.bold;
    default:
      return fonts.regular;
  }
}

/** Échelle typographique : 10 / 13 / 14 / 16 / 17 / 22 / 24 / 32 / 44 */
export const fontSize = { xxs: 10, xs: 13, sm: 14, md: 16, lg: 17, xl: 22, xxl: 32 } as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** Les grands titres sont resserrés (lettrage négatif) : c'est ce qui donne l'aspect « premium ». */
export const typography = {
  /** Chiffre héros : prix, heure d'arrivée */
  display: { fontSize: 44, fontWeight: fontWeight.bold, lineHeight: 50, letterSpacing: -1.4, fontVariant: ['tabular-nums'] },
  title: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold, lineHeight: 38, letterSpacing: -0.8 },
  /** Titre d'en-tête d'écran (ScreenHeader) */
  screenTitle: { fontSize: 24, fontWeight: fontWeight.bold, lineHeight: 30, letterSpacing: -0.5 },
  heading: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, lineHeight: 28, letterSpacing: -0.4 },
  subheading: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontSize: fontSize.md, fontWeight: fontWeight.regular, lineHeight: 22 },
  label: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, lineHeight: 18 },
  /** Libellé de bouton */
  button: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold, lineHeight: 22, letterSpacing: -0.2 },
  caption: { fontSize: fontSize.xs, fontWeight: fontWeight.regular, lineHeight: 18 },
  /** Pastilles de compteur (badge de notification) */
  micro: { fontSize: fontSize.xxs, fontWeight: fontWeight.bold, lineHeight: 12 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
