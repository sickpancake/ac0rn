-- Supabase's "enable RLS automatically" setting adds this SECURITY DEFINER helper; nobody should call it over the API.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
