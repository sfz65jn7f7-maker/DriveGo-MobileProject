import { Polyline } from 'react-native-maps';
import { useTheme } from '@/theme';
import type { Coords } from '@/types';

/** Tracé monochrome (blanc sur carte sombre, noir sur carte claire), comme les marqueurs. */
export function RoutePolyline({ coordinates }: { coordinates: Coords[] }) {
  const { colors } = useTheme();
  return <Polyline coordinates={coordinates} strokeColor={colors.text} strokeWidth={4} lineCap="round" lineJoin="round" />;
}
