create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  username text,
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null
    or username = ''
    or (
      char_length(username) between 3 and 20
      and username = lower(username)
      and username ~ '^[a-z0-9_.]+$'
    )
  )
);

alter table public.profiles add column if not exists avatar_url text;

create unique index if not exists profiles_username_unique_idx
  on public.profiles (username)
  where username is not null and username <> '';

alter table public.profiles enable row level security;

drop policy if exists "Profiles are readable by their owner" on public.profiles;
create policy "Profiles are readable by their owner"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Profiles are insertable by their owner" on public.profiles;
create policy "Profiles are insertable by their owner"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Profiles are updatable by their owner" on public.profiles;
create policy "Profiles are updatable by their owner"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Profiles are deletable by their owner" on public.profiles;
create policy "Profiles are deletable by their owner"
  on public.profiles for delete
  using (auth.uid() = id);
