/**
 * Complète app.json au moment du build.
 *
 * Carte Google sur Android : dans Expo Go elle marche sans rien faire, mais dans une vraie version
 * de l'app (APK, eas build) Google Maps exige une clé, sinon la carte reste vide ou l'app plante.
 * La clé est lue dans .env (EXPO_PUBLIC_GOOGLE_MAPS_API_KEY) ou dans les variables d'environnement EAS.
 * Voir https://docs.expo.dev/versions/v58.0.0/sdk/map-view/#deploy-app-with-google-maps
 */
module.exports = ({ config }) => {
  const googleMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!googleMapsKey) return config;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: googleMapsKey }]],
  };
};
