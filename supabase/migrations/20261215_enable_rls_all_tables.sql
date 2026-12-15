-- Defense in depth: selain "licenses", tabel lain hanya diakses lewat
-- service role (Edge Functions/Express). Dengan RLS aktif dan tanpa policy
-- untuk anon/authenticated, kunci anon tidak bisa membaca/menulis tabel ini.
alter table if exists public.program_types enable row level security;
alter table if exists public.user_progress enable row level security;
alter table if exists public.app_settings enable row level security;

do $$
begin
  if to_regclass('public.program_types') is not null then
    execute 'create policy "service_role_all" on public.program_types for all to service_role using (true) with check (true)';
  end if;
exception when duplicate_object then null;
end $$;

do $$
begin
  if to_regclass('public.user_progress') is not null then
    execute 'create policy "service_role_all" on public.user_progress for all to service_role using (true) with check (true)';
  end if;
exception when duplicate_object then null;
end $$;

do $$
begin
  if to_regclass('public.app_settings') is not null then
    execute 'create policy "service_role_all" on public.app_settings for all to service_role using (true) with check (true)';
  end if;
exception when duplicate_object then null;
end $$;
