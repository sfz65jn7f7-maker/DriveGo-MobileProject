import { forwardRef } from 'react';
import { StyleSheet } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import MapView from 'react-native-maps';
import type { Region } from 'react-native-maps';
import { DEFAULT_REGION } from '@/constants/config';
import { useTheme } from '@/theme';

type Props = {
  initialRegion?: Region;
  showsUserLocation?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Appelé quand l'utilisateur fait glisser la carte (arrête le suivi de position) */
  onPanDrag?: () => void;
};

/** Carte unique de l'appli (Apple Plans) : sombre ou claire selon le thème de l'appli. */
export const AppMap = forwardRef<MapView, Props>(function AppMap(
  { initialRegion = DEFAULT_REGION, showsUserLocation = true, style, children, onPanDrag },
  ref,
) {
  const { isDark } = useTheme();
  return (
    <MapView
      ref={ref}
      style={[styles.map, style]}
      // Apple Plans : suit le thème de l'appli, pas celui du téléphone ; rendu atténué, plus premium
      userInterfaceStyle={isDark ? 'dark' : 'light'}
      mapType="mutedStandard"
      showsPointsOfInterests={false}
      showsCompass={false}
      initialRegion={initialRegion}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
      toolbarEnabled={false}
      onPanDrag={onPanDrag}
    >
      {children}
    </MapView>
  );
});

const styles = StyleSheet.create({
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});