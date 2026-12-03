-- Fantasy NBA | Fase 2: jogadores
-- Rode este arquivo no SQL Editor do Supabase (depois do schema.sql da Fase 1).

create type public.player_position as enum ('PG', 'SG', 'SF', 'PF', 'C');

create table public.players (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  nba_team   text not null,
  position   public.player_position not null,
  price      integer not null check (price between 3000 and 12000 and price % 100 = 0),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, nba_team)
);

alter table public.players enable row level security;

-- Todos os usuários logados veem os jogadores
create policy "players_select" on public.players
  for select to authenticated using (true);

-- Só o admin cadastra, edita e remove
create policy "players_insert_admin" on public.players
  for insert to authenticated with check (public.is_admin());

create policy "players_update_admin" on public.players
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "players_delete_admin" on public.players
  for delete to authenticated using (public.is_admin());
