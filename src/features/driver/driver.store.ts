import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { RideRequest } from '@/types';

type DriverState = {
  /** Mémorisé : le chauffeur reste en ligne après un redémarrage de l'app. */
  online: boolean;
  /** Course acceptée en cours (côté chauffeur). */
  activeRequest: RideRequest | null;
  /** Acceptation de la course (début du trajet vers le passager) */
  acceptedAt: number | null;
  /** Passager monté à bord */
  boardedAt: number | null;
  setOnline: (online: boolean) => void;
  setActiveRequest: (request: RideRequest | null) => void;
  setBoarded: () => void;
  /** Déconnexion : hors ligne, aucune course */
  reset: () => void;
};

export const useDriverStore = create<DriverState>()(
  persist(
    (set) => ({
      online: false,
      activeRequest: null,
      acceptedAt: null,
      boardedAt: null,
      setOnline: (online) => set({ online }),
      setActiveRequest: (activeRequest) =>
        set({ activeRequest, acceptedAt: activeRequest ? Date.now() : null, boardedAt: null }),
      setBoarded: () => set({ boardedAt: Date.now() }),
      reset: () => set({ online: false, activeRequest: null, acceptedAt: null, boardedAt: null }),
    }),
    { name: 'drivego-driver', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
