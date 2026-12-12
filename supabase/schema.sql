-- Chess Academy – lược đồ Supabase
-- Chạy trong Supabase SQL Editor. Bật Email auth trong Authentication → Providers.

create table if not exists public.user_progress (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.games (
  id             text primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  played_at      timestamptz not null default now(),
  mode           text not null check (mode in ('ai','local')),
  ai_level       int,
  player_color   text not null check (player_color in ('w','b')),
  result         text not null,
  outcome        text check (outcome in ('win','loss','draw')),
  reason         text,
  pgn            text not null,
  accuracy_white numeric,
  accuracy_black numeric
);
create index if not exists games_user_idx on public.games(user_id, played_at desc);

alter table public.user_progress enable row level security;
alter table public.games enable row level security;

drop policy if exists "own progress" on public.user_progress;
create policy "own progress" on public.user_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own games" on public.games;
create policy "own games" on public.games
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
