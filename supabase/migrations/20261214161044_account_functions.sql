-- Suppression de compte par l'utilisateur lui-même (exigence App Store / Play Store).
-- Supprime auth.users ; le reste (profil, courses, messages...) part en cascade.
create function public.delete_my_account()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke execute on function public.delete_my_account from anon, public;
grant execute on function public.delete_my_account to authenticated;
