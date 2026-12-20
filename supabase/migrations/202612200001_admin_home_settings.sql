-- Admin home customization for class-web.
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user', 'admin'));
update public.profiles set role = 'admin' where lower(email) = 'phamtung23052011@gmail.com';

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.site_settings (
  id boolean primary key default true check (id = true),
  background_url text,
  title_color text not null default '#f9f8f5',
  body_color text not null default '#f5e9dc',
  accent_color text not null default '#ff6a2c',
  updated_at timestamptz not null default now(),
  constraint site_settings_colors_check check (title_color ~ '^#[0-9A-Fa-f]{6}$' and body_color ~ '^#[0-9A-Fa-f]{6}$' and accent_color ~ '^#[0-9A-Fa-f]{6}$')
);
insert into public.site_settings (id) values (true) on conflict (id) do nothing;

create or replace function public.touch_site_settings_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists site_settings_updated_at on public.site_settings;
create trigger site_settings_updated_at before update on public.site_settings for each row execute function public.touch_site_settings_updated_at();

alter table public.site_settings enable row level security;
drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "site_settings_admin_write" on public.site_settings;
create policy "site_settings_admin_write" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on table public.site_settings from anon, authenticated;
grant select on table public.site_settings to anon, authenticated;
grant insert, update, delete on table public.site_settings to authenticated;
grant all on table public.site_settings to service_role;

insert into storage.buckets (id, name, public) values ('site-assets', 'site-assets', true) on conflict (id) do update set public = true;
drop policy if exists "site_assets_public_read" on storage.objects;
create policy "site_assets_public_read" on storage.objects for select to anon, authenticated using (bucket_id = 'site-assets');
drop policy if exists "site_assets_admin_insert" on storage.objects;
create policy "site_assets_admin_insert" on storage.objects for insert to authenticated with check (bucket_id = 'site-assets' and public.is_admin());
drop policy if exists "site_assets_admin_update" on storage.objects;
create policy "site_assets_admin_update" on storage.objects for update to authenticated using (bucket_id = 'site-assets' and public.is_admin()) with check (bucket_id = 'site-assets' and public.is_admin());
drop policy if exists "site_assets_admin_delete" on storage.objects;
create policy "site_assets_admin_delete" on storage.objects for delete to authenticated using (bucket_id = 'site-assets' and public.is_admin());
