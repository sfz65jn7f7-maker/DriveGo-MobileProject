import { create } from 'zustand';
import { secureStorage } from '@/services/storage';
import { authService } from '@/services/auth.service';
import { queryClient } from '@/services/queryClient';
import { useRideStore } from '@/store/ride.store';
import { usePlacesStore } from '@/store/places.store';
import { useDriverStore } from '@/features/driver/driver.store';
import type { Role, User } from '@/types';

const TOKEN_KEY = 'drivego.token';
const USER_KEY = 'drivego.user';

type AuthState = {
  user: User | null;
  token: string | null;
  /**
   * Rôle actuellement actif. V1 : toujours égal à user.role.
   * Prévu pour évoluer vers un compte à deux rôles (mode passager / chauffeur basculable).
   */
  activeRole: Role | null;
  /** true quand le token a fini d'être lu au démarrage */
  isReady: boolean;

  hydrate: () => Promise<void>;
  login: (user: User, token: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<User>) => Promise<void>;
  setActiveRole: (role: Role) => void;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  activeRole: null,
  isReady: false,

  hydrate: async () => {
    try {
      const [token, raw] = await Promise.all([
        secureStorage.get(TOKEN_KEY),
        secureStorage.get(USER_KEY),
      ]);
      // Mode Supabase : l'utilisateur mémorisé n'est valable que si la session Supabase l'est aussi.
      // Serveur injoignable (IP changée, hors réseau) : on n'attend pas plus de 5 s, sinon le splash reste bloqué
      const sessionTimeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5000));
      if (token && raw && (await Promise.race([authService.hasSession(), sessionTimeout]))) {
        const user = JSON.parse(raw) as User;
        set({ user, token, activeRole: user.role });
      }
    } catch {
      // session illisible : on démarre déconnecté
    } finally {
      set({ isReady: true });
    }
  },

  login: async (user, token) => {
    await secureStorage.set(TOKEN_KEY, token);
    await secureStorage.set(USER_KEY, JSON.stringify(user));
    set({ user, token, activeRole: user.role });
  },

  logout: async () => {
    await authService.signOut().catch(() => undefined);
    await secureStorage.remove(TOKEN_KEY);
    await secureStorage.remove(USER_KEY);
    // Données liées au compte : le prochain utilisateur ne doit voir ni la course, ni les lieux, ni le cache
    useRideStore.getState().reset();
    usePlacesStore.getState().clearRecent();
    useDriverStore.getState().reset();
    queryClient.clear();
    set({ user: null, token: null, activeRole: null });
  },

  updateUser: async (patch) => {
    const current = get().user;
    if (!current) return;
    const user = { ...current, ...patch };
    await secureStorage.set(USER_KEY, JSON.stringify(user));
    set({ user });
  },

  setActiveRole: (activeRole) => set({ activeRole }),
}));
