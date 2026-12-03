-- Fantasy NBA | Fase 6: valorização automática
-- Rode no SQL Editor do Supabase (depois do fase5.sql).

-- "form" é a média móvel de pontos fantasy por jogo (vazia = ainda parte do preço cadastrado)
alter table public.players add column form numeric(8, 3);

-- Parâmetros ajustáveis (uma única linha)
create table public.valuation_settings (
  id         boolean primary key default true check (id),
  factor     numeric not null default 200 check (factor > 0),
  weight_new numeric not null default 0.3 check (weight_new between 0 and 1),
  max_step   integer not null default 1000 check (max_step >= 100 and max_step % 100 = 0)
);
insert into public.valuation_settings default values;

alter table public.valuation_settings enable row level security;
create policy "valuation_settings_select" on public.valuation_settings
  for select to authenticated using (true);
create policy "valuation_settings_update_admin" on public.valuation_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Histórico de preços (uma linha por jogador por rodada em que ele jogou)
create table public.price_history (
  id         uuid primary key default gen_random_uuid(),
  player_id  uuid not null references public.players (id),
  round_id   uuid not null references public.rounds (id) on delete cascade,
  old_price  integer not null,
  new_price  integer not null,
  round_avg  numeric(7, 2) not null,
  created_at timestamptz not null default now(),
  unique (round_id, player_id)
);

alter table public.price_history enable row level security;
create policy "price_history_select" on public.price_history
  for select to authenticated using (true);

-- Se o admin mudar um preço na mão, a média do jogador recomeça a partir desse preço
create or replace function public.reset_form_on_manual_price()
returns trigger
language plpgsql
as $$
begin
  if new.price is distinct from old.price and coalesce(current_setting('app.valuation', true), '') <> 'on' then
    new.form := null;
  end if;
  return new;
end;
$$;

create trigger players_manual_price
  before update of price on public.players
  for each row execute function public.reset_form_on_manual_price();

-- Recalcula os preços de quem jogou na rodada:
--   média nova = (1 - peso) * média antiga + peso * média da rodada (pontos fantasy por jogo)
--   preço = média nova * fator, em múltiplos de 100, entre 3.000 e 12.000 e limitado por max_step
create or replace function public.apply_valuation(p_round uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  s           public.valuation_settings%rowtype;
  r           record;
  v_old_form  numeric;
  v_avg       numeric;
  v_new_form  numeric;
  v_new       integer;
  n           integer := 0;
begin
  perform set_config('app.valuation', 'on', true);
  select * into s from public.valuation_settings where id = true;

  for r in
    select p.id as player_id, p.price, p.form, st.fantasy, st.games
    from public.round_stats st
    join public.players p on p.id = st.player_id
    where st.round_id = p_round
      and st.games > 0
      and not exists (select 1 from public.price_history h where h.round_id = p_round and h.player_id = p.id)
  loop
    v_old_form := coalesce(r.form, r.price / s.factor);
    v_avg := r.fantasy / r.games;
    v_new_form := (1 - s.weight_new) * v_old_form + s.weight_new * v_avg;

    v_new := (round(v_new_form * s.factor / 100) * 100)::integer;
    v_new := greatest(r.price - s.max_step, least(r.price + s.max_step, v_new));
    v_new := greatest(3000, least(12000, v_new));

    update public.players set price = v_new, form = v_new_form where id = r.player_id;
    insert into public.price_history (player_id, round_id, old_price, new_price, round_avg)
    values (r.player_id, p_round, r.price, v_new, v_avg);
    n := n + 1;
  end loop;

  return n;
end;
$$;

revoke all on function public.apply_valuation(uuid) from public;

-- Fechar a rodada agora também atualiza os preços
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

  perform public.apply_valuation(r.id);

  update public.rounds set status = 'closed', closed_at = now() where id = r.id;
end;
$$;
