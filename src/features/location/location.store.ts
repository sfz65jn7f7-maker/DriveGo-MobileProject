import { create } from 'zustand';
import type { LocationStatus } from './location.permissions';
import type { Coords } from '@/types';

/**
 * Source unique de la position pour toute l'app.
 * Alimentée par useLocationTracker (monté une fois dans le layout racine).
 */
type LocationState = {
  status: LocationStatus;
  coords: Coords | null;
  /** Précision en mètres de la dernière position */
  accuracy: number | null;
  updatedAt: number | null;
  setStatus: (status: LocationStatus) => void;
  setPosition: (coords: Coords, accuracy?: number | null) => void;
};

export const useLocationStore = create<LocationState>((set) => ({
  status: 'undetermined',
  coords: null,
  accuracy: null,
  updatedAt: null,
  setStatus: (status) => set({ status }),
  setPosition: (coords, accuracy = null) => set({ coords, accuracy, updatedAt: Date.now() }),
}));
