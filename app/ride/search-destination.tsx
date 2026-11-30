import { Redirect } from 'expo-router';
import { useUiStore } from '@/store/ui.store';
import { ROUTES } from '@/constants/routes';

/**
 * La recherche de lieu se fait maintenant dans le panneau (bottom sheet) de l'accueil,
 * sans changer de page. Cette route reste pour les anciens liens : elle ouvre la recherche sur l'accueil.
 */
export default function SearchDestinationRedirect() {
  // Demande d'ouverture (lue par l'accueil au montage) — pas de setState React ici
  useUiStore.setState({ pendingSheet: 'search' });
  return <Redirect href={ROUTES.passenger.home} />;
}
