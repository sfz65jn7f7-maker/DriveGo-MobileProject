import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { useTheme, radius, shadows } from '@/theme';
import type { Coords } from '@/types';

type Props = { coordinate: Coords; kind: 'pickup' | 'destination'; title?: string };

/**
 * Départ (rond) et arrivée (carré), monochromes comme le tracé :
 * forme pleine couleur du texte, cœur couleur du fond — lisible sur la carte claire ou sombre.
 */
export const PlaceMarker = memo(function PlaceMarker({ coordinate, kind, title }: Props) {
  const { colors } = useTheme();
  const square = kind === 'destination';
  return (
    <Marker coordinate={coordinate} title={title} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}>
      <View style={[styles.outer, square && styles.outerSquare, { backgroundColor: colors.text }, shadows.md]}>
        <View style={[styles.inner, square && styles.innerSquare, { backgroundColor: colors.background }]} />
      </View>
    </Marker>
  );
});

const styles = StyleSheet.create({
  outer: { width: 20, height: 20, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  outerSquare: { borderRadius: 4 },
  inner: { width: 7, height: 7, borderRadius: radius.pill },
  innerSquare: { borderRadius: 1 },
});
