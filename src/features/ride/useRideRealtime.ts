import { useEffect } from 'react';
import { config } from '@/constants/config';
import { queryClient } from '@/services/queryClient';
import { supabase } from '@/services/supabase';
import { useRideStore } from '@/store/ride.store';

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/**
 * Temps réel de la course active : dès qu'une offre arrive ou que la course change de statut,
 * le serveur prévient l'app, qui relit les données tout de suite (au lieu d'attendre la prochaine relecture).
 * La relecture régulière reste en place en secours si la connexion temps réel tombe.
 * Monté une fois dans le layout racine.
 */
export function useRideRealtime() {
  const rideId = useRideStore((s) => s.activeRideId);

  useEffect(() => {
    if (config.useMocks || !rideId || !isUuid(rideId)) return;

    const channel = supabase
      .channel(`ride:${rideId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_offers', filter: `ride_id=eq.${rideId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['rides', rideId, 'offers'] });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rides', filter: `id=eq.${rideId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['rides', rideId], exact: true });
        void queryClient.invalidateQueries({ queryKey: ['rides', 'history'] });
      })
      .subscribe((status) => {
        // Abonnement établi : relecture unique pour ne rien rater de ce qui a changé juste avant
        if (status === 'SUBSCRIBED') void queryClient.invalidateQueries({ queryKey: ['rides', rideId] });
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [rideId]);
}
