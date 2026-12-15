-- =============================================================================
-- Temps réel : diffuse les changements de ces tables aux apps abonnées (Supabase Realtime).
-- Les règles RLS s'appliquent : chacun ne reçoit que les lignes qu'il a le droit de lire.
-- Annulation : alter publication supabase_realtime drop table public.<table>;
-- =============================================================================
do $$
declare
  t text;
begin
  foreach t in array array['rides', 'ride_offers', 'messages', 'notifications'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
