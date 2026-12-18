-- Modz 4 U initial managed-backend schema for Supabase.
-- Run this in Supabase Dashboard > SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Creator' check (char_length(display_name) between 1 and 40),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 40),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text check (description is null or char_length(description) <= 300),
  is_live boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists channels_owner_id_idx on public.channels(owner_id);
create index if not exists channels_is_live_idx on public.channels(is_live);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Creator'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.channels enable row level security;

-- Users can read their own profile and update only their display name.
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
for select to authenticated using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- A user can manage only channels they own.
drop policy if exists "Owners can read own channels" on public.channels;
create policy "Owners can read own channels" on public.channels
for select to authenticated using (auth.uid() = owner_id);

drop policy if exists "Owners can create own channels" on public.channels;
create policy "Owners can create own channels" on public.channels
for insert to authenticated with check (auth.uid() = owner_id);

drop policy if exists "Owners can update own channels" on public.channels;
create policy "Owners can update own channels" on public.channels
for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete own channels" on public.channels;
create policy "Owners can delete own channels" on public.channels
for delete to authenticated using (auth.uid() = owner_id);

-- IMPORTANT: role is not user-editable through the UI. Promote your own account
-- to admin manually in the SQL Editor after registering:
-- update public.profiles set role = 'admin' where id = 'YOUR_AUTH_USER_UUID';

create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.role is distinct from old.role then
    raise exception 'Profile role can only be changed by a trusted administrator.';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists prevent_profile_role_change on public.profiles;
create trigger prevent_profile_role_change
before update on public.profiles
for each row execute function public.prevent_self_role_change();
