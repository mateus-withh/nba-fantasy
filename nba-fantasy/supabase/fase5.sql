-- Fantasy NBA | Fase 5: rodadas e pontuação
-- Rode no SQL Editor do Supabase (depois do fase4.sql).

create table public.rounds (
  id         uuid primary key default gen_random_uuid(),
  number     integer not null unique,
  starts_on  date not null,
  lock_at    timestamptz not null,
  status     text not null default 'scheduled' check (status in ('scheduled', 'closed')),
  closed_at  timestamptz,
  created_at timestamptz not null default now()
);

-- Totais de cada jogador na rodada (soma dos jogos da semana)
create table public.round_stats (
  round_id  uuid not null references public.rounds (id) on delete cascade,
  player_id uuid not null references public.players (id),
  games     integer not null default 0 check (games >= 0),
  points    integer not null default 0 check (points >= 0),
  rebounds  integer not null default 0 check (rebounds >= 0),
  assists   integer not null default 0 check (assists >= 0),
  steals    integer not null default 0 check (steals >= 0),
  blocks    integer not null default 0 check (blocks >= 0),
  turnovers integer not null default 0 check (turnovers >= 0),
  fantasy   numeric(8, 2) generated always as (
    points + rebounds * 1.25 + assists * 1.5 + steals * 2 + blocks * 2 - turnovers * 0.5
  ) stored,
  primary key (round_id, player_id)
);

-- Foto do elenco de cada usuário no fechamento, com os pontos de cada vaga
create table public.round_scores (
  round_id  uuid not null references public.rounds (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  slot      text not null check (slot in ('PG', 'SG', 'SF', 'PF', 'C', 'SIXTH')),
  player_id uuid not null references public.players (id),
  fantasy   numeric(8, 2) not null default 0,
  primary key (round_id, user_id, slot)
);

alter table public.rounds enable row level security;
alter table public.round_stats enable row level security;
alter table public.round_scores enable row level security;

create policy "rounds_select" on public.rounds for select to authenticated using (true);
create policy "rounds_insert_admin" on public.rounds for insert to authenticated with check (public.is_admin());
create policy "rounds_update_admin" on public.rounds for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "rounds_delete_admin" on public.rounds for delete to authenticated using (public.is_admin());

create policy "round_stats_select" on public.round_stats for select to authenticated using (true);
create policy "round_stats_insert_admin" on public.round_stats for insert to authenticated with check (public.is_admin());
create policy "round_stats_update_admin" on public.round_stats for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "round_stats_delete_admin" on public.round_stats for delete to authenticated using (public.is_admin());

create policy "round_scores_select" on public.round_scores for select to authenticated using (true);

-- Mercado aberto = nenhuma rodada não fechada com o horário de travamento já passado
create or replace function public.market_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.rounds where status <> 'closed' and lock_at <= now());
$$;

-- Com o mercado fechado, os lances abertos expiram e as reservas voltam para o caixa
create or replace function public.sync_market()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r      record;
  v_open boolean := public.market_open();
begin
  if not v_open then
    for r in select * from public.bids where status = 'open' for update loop
      update public.wallets set cash = cash + r.amount where user_id = r.bidder_id;
      update public.bids set status = 'expired', resolved_at = now() where id = r.id;
    end loop;
  end if;
  return v_open;
end;
$$;

-- Trava no banco: com o mercado fechado, ninguém mexe em elenco nem dá lance
create or replace function public.guard_market()
returns trigger
language plpgsql
as $$
begin
  if not public.market_open() then
    raise exception 'Mercado fechado: rodada em andamento.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger roster_market_guard
  before insert or delete on public.roster_slots
  for each row execute function public.guard_market();

create trigger bids_market_guard
  before insert on public.bids
  for each row execute function public.guard_market();

-- Fecha a rodada: registra a pontuação de cada vaga dos elencos
create or replace function public.close_round(p_round uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.rounds%rowtype;
begin
  if not public.is_admin() then raise exception 'Só o admin fecha rodadas.'; end if;

  select * into r from public.rounds where id = p_round for update;
  if not found then raise exception 'Rodada não encontrada.'; end if;
  if r.status = 'closed' then raise exception 'Essa rodada já está fechada.'; end if;
  if r.lock_at > now() then raise exception 'Só dá para fechar a rodada depois do travamento.'; end if;

  insert into public.round_scores (round_id, user_id, slot, player_id, fantasy)
  select r.id, rs.user_id, rs.slot, rs.player_id, coalesce(st.fantasy, 0)
  from public.roster_slots rs
  left join public.round_stats st on st.round_id = r.id and st.player_id = rs.player_id;

  update public.rounds set status = 'closed', closed_at = now() where id = r.id;
end;
$$;

-- Corrige a pontuação de uma rodada já fechada depois de ajustar estatísticas
create or replace function public.recalc_round(p_round uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Só o admin recalcula pontos.'; end if;
  if not exists (select 1 from public.rounds where id = p_round and status = 'closed') then
    raise exception 'Só dá para recalcular rodadas fechadas.';
  end if;

  update public.round_scores sc
  set fantasy = coalesce(
    (select st.fantasy from public.round_stats st where st.round_id = sc.round_id and st.player_id = sc.player_id), 0)
  where sc.round_id = p_round;
end;
$$;

revoke all on function public.sync_market() from public;
revoke all on function public.close_round(uuid) from public;
revoke all on function public.recalc_round(uuid) from public;
grant execute on function public.sync_market() to authenticated;
grant execute on function public.close_round(uuid) to authenticated;
grant execute on function public.recalc_round(uuid) to authenticated;
