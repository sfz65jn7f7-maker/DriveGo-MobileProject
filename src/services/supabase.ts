import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { config } from '@/constants/config';

/**
 * Client Supabase unique.
 * La session (jetons d'accès et de rafraîchissement) est conservée dans AsyncStorage :
 * SecureStore est limité à 2 Ko par valeur, trop peu pour une session Supabase.
 */
export const supabase = createClient(config.supabaseUrl || 'http://localhost', config.supabaseAnonKey || 'missing', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Rafraîchit le jeton uniquement quand l'app est au premier plan (recommandation Supabase pour React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
