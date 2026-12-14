import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { Icon } from '@/components/ui/Icon';
import { useTheme, radius, shadows } from '@/theme';
import type { Coords } from '@/types';

type Props = { coordinate: Coords; title?: string };

/** Voiture du chauffeur, monochrome comme le tracé. Mémorisé : pas de re-render inutile de la carte. */
export const DriverMarker = memo(function DriverMarker({ coordinate, title }: Props) {
  const { colors } = useTheme();
  return (
    <Marker coordinate={coordinate} title={title} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}>
      <View style={[styles.bubble, { backgroundColor: colors.text, borderColor: colors.background }, shadows.md]}>
        <Icon name="car.fill" size={16} color={colors.background} />
      </View>
    </Marker>
  );
});

const styles = StyleSheet.create({
  bubble: { width: 36, height: 36, borderRadius: radius.pill, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
