/**
 * Palette Drive Go! — direction « premium sombre » (monochrome, façon Uber).
 * - primary : l'action principale est noir / blanc (jamais de bleu « template »).
 * - brand   : le bleu Drive Go!, réservé au « vivant » (position, suivi, liens forts).
 * - accent  : le jaune Drive Go!, en touche rare (notes, prix mis en avant).
 * Gris neutres (sans teinte bleue). Aucune couleur en dur ailleurs.
 */
export const lightColors = {
  primary: '#000000',
  onPrimary: '#FFFFFF',
  brand: '#1B6098',
  onBrand: '#FFFFFF',
  accent: '#FFB800',
  background: '#FFFFFF',
  surface: '#F3F3F3',
  surfaceElevated: '#FFFFFF',
  /** Remplissage des champs, pastilles et boutons ronds posés sur le fond */
  fill: '#EFEFEF',
  text: '#000000',
  textSecondary: '#6B6B6B',
  border: '#E6E6E6',
  success: '#0E9F57',
  warning: '#D97A00',
  danger: '#E11D2A',
  onDanger: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.5)',
};

export const darkColors: typeof lightColors = {
  primary: '#FFFFFF',
  onPrimary: '#000000',
  brand: '#4C9BFF',
  onBrand: '#FFFFFF',
  accent: '#FFC933',
  background: '#000000',
  surface: '#151515',
  surfaceElevated: '#1F1F1F',
  fill: '#1F1F1F',
  text: '#FFFFFF',
  textSecondary: '#9A9A9A',
  border: '#2A2A2A',
  success: '#2FD07A',
  warning: '#FFB020',
  danger: '#FF4D4F',
  onDanger: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.7)',
};

export type Colors = typeof lightColors;
