import { create } from 'zustand';

/**
 * Demandes d'ouverture du panneau de réservation de l'accueil depuis un autre écran
 * (« Réserver une course » dans l'activité, « Modifier mon prix » dans les offres).
 */
type UiState = {
  pendingSheet: 'search' | 'price' | null;
  requestSheet: (step: 'search' | 'price') => void;
  clearSheetRequest: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  pendingSheet: null,
  requestSheet: (pendingSheet) => set({ pendingSheet }),
  clearSheetRequest: () => set({ pendingSheet: null }),
}));
