-- Fantasy NBA | Fase 4: lances
-- Rode no SQL Editor do Supabase (depois do fase3.sql).

create table public.bids (
  id          uuid primary key default gen_random_uuid(),
  bidder_id   uuid not null references public.profiles (id) on delete cascade,
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  player_id   uuid not null references public.players (id),
  slot        text not null check (slot in ('PG', 'SG', 'SF', 'PF', 'C', 'SIXTH')),
  amount      integer not null check (amount > 0),
  status      text not null default 'open'
              check (status in ('open', 'accepted', 'rejected', 'cancelled', 'expired')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

-- Um lance aberto por jogador, e uma vaga de destino reservada por lance aberto
create unique index bids_one_open_per_player on public.bids (player_id) where status = 'open';
create unique index bids_one_open_per_slot on public.bids (bidder_id, slot) where status = 'open';

alter table public.bids enable row level security;
create policy "bids_select_involved" on public.bids
  for select to authenticated using (bidder_id = auth.uid() or owner_id = auth.uid());

alter table public.transactions drop constraint transactions_type_check;
alter table public.transactions add constraint transactions_type_check
  check (type in ('buy', 'sell', 'bid_buy', 'bid_sell'));

-- Dar lance: o valor sai do caixa e fica reservado no lance
create or replace function public.place_bid(p_player uuid, p_amount integer, p_slot text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_owner  uuid;
  v_price  integer;
  v_pos    public.player_position;
  v_active boolean;
  v_cash   integer;
begin
  if v_uid is null then raise exception 'Faça login para dar um lance.'; end if;
  if p_slot not in ('PG', 'SG', 'SF', 'PF', 'C', 'SIXTH') then raise exception 'Vaga inválida.'; end if;

  select price, position, active into v_price, v_pos, v_active from public.players where id = p_player;
  if not found then raise exception 'Jogador não encontrado.'; end if;
  if not v_active then raise exception 'Esse jogador está inativo.'; end if;

  select user_id into v_owner from public.roster_slots where player_id = p_player;
  if v_owner is null then raise exception 'Esse jogador está livre. Compre direto no mercado.'; end if;
  if v_owner = v_uid then raise exception 'Você já é o dono desse jogador.'; end if;

  if p_slot <> 'SIXTH' and v_pos::text <> p_slot then raise exception 'Esse jogador não joga nessa posição.'; end if;
  if p_amount < v_price then raise exception 'O lance precisa ser igual ou maior que o preço atual (%).', v_price; end if;
  if exists (select 1 from public.roster_slots where user_id = v_uid and slot = p_slot) then raise exception 'Essa vaga já está ocupada.'; end if;
  if exists (select 1 from public.bids where player_id = p_player and status = 'open') then raise exception 'Já existe um lance aberto por esse jogador.'; end if;
  if exists (select 1 from public.bids where bidder_id = v_uid and slot = p_slot and status = 'open') then raise exception 'Essa vaga já está reservada para outro lance seu.'; end if;

  select cash into v_cash from public.wallets where user_id = v_uid for update;
  if v_cash is null or v_cash < p_amount then raise exception 'Caixa insuficiente.'; end if;

  update public.wallets set cash = cash - p_amount where user_id = v_uid;
  insert into public.bids (bidder_id, owner_id, player_id, slot, amount)
  values (v_uid, v_owner, p_player, p_slot, p_amount);
end;
$$;

-- O dono aceita (jogador e dinheiro trocam de mãos) ou recusa (a reserva volta)
create or replace function public.respond_bid(p_bid uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  b            public.bids%rowtype;
  v_owner_slot text;
begin
  select * into b from public.bids where id = p_bid for update;
  if not found or b.status <> 'open' then raise exception 'Esse lance não está mais aberto.'; end if;
  if b.owner_id <> v_uid then raise exception 'Só o dono do jogador responde ao lance.'; end if;

  if not p_accept then
    update public.wallets set cash = cash + b.amount where user_id = b.bidder_id;
    update public.bids set status = 'rejected', resolved_at = now() where id = b.id;
    return;
  end if;

  select slot into v_owner_slot from public.roster_slots
    where user_id = b.owner_id and player_id = b.player_id for update;
  if not found then raise exception 'Você não é mais dono desse jogador.'; end if;
  if exists (select 1 from public.roster_slots where user_id = b.bidder_id and slot = b.slot) then
    raise exception 'A vaga do comprador foi ocupada. Recuse o lance.';
  end if;

  delete from public.roster_slots where user_id = b.owner_id and slot = v_owner_slot;
  insert into public.roster_slots (user_id, slot, player_id) values (b.bidder_id, b.slot, b.player_id);
  update public.wallets set cash = cash + b.amount where user_id = b.owner_id;
  insert into public.transactions (user_id, type, player_id, amount) values
    (b.owner_id, 'bid_sell', b.player_id, b.amount),
    (b.bidder_id, 'bid_buy', b.player_id, b.amount);
  update public.bids set status = 'accepted', resolved_at = now() where id = b.id;
end;
$$;

-- Quem deu o lance pode cancelar enquanto estiver aberto
create or replace function public.cancel_bid(p_bid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bids%rowtype;
begin
  select * into b from public.bids where id = p_bid for update;
  if not found or b.status <> 'open' then raise exception 'Esse lance não está mais aberto.'; end if;
  if b.bidder_id <> auth.uid() then raise exception 'Só quem deu o lance pode cancelar.'; end if;

  update public.wallets set cash = cash + b.amount where user_id = b.bidder_id;
  update public.bids set status = 'cancelled', resolved_at = now() where id = b.id;
end;
$$;

-- Expira todos os lances abertos e devolve as reservas (a Fase 5 vai chamar isso no travamento da rodada)
create or replace function public.expire_open_bids()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
begin
  if not public.is_admin() then raise exception 'Só o admin pode expirar lances.'; end if;
  for r in select * from public.bids where status = 'open' for update loop
    update public.wallets set cash = cash + r.amount where user_id = r.bidder_id;
    update public.bids set status = 'expired', resolved_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Compra direta não pode usar uma vaga reservada para um lance aberto
create or replace function public.buy_player(p_player uuid, p_slot text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_price  integer;
  v_pos    public.player_position;
  v_active boolean;
  v_cash   integer;
begin
  if v_uid is null then raise exception 'Faça login para comprar.'; end if;
  if p_slot not in ('PG', 'SG', 'SF', 'PF', 'C', 'SIXTH') then raise exception 'Vaga inválida.'; end if;

  select price, position, active into v_price, v_pos, v_active from public.players where id = p_player;
  if not found then raise exception 'Jogador não encontrado.'; end if;
  if not v_active then raise exception 'Esse jogador está inativo.'; end if;
  if p_slot <> 'SIXTH' and v_pos::text <> p_slot then raise exception 'Esse jogador não joga nessa posição.'; end if;
  if exists (select 1 from public.roster_slots where player_id = p_player) then raise exception 'Esse jogador já tem dono.'; end if;
  if exists (select 1 from public.roster_slots where user_id = v_uid and slot = p_slot) then raise exception 'Essa vaga já está ocupada.'; end if;
  if exists (select 1 from public.bids where bidder_id = v_uid and slot = p_slot and status = 'open') then raise exception 'Essa vaga está reservada para um lance aberto.'; end if;

  select cash into v_cash from public.wallets where user_id = v_uid for update;
  if v_cash is null or v_cash < v_price then raise exception 'Caixa insuficiente.'; end if;

  update public.wallets set cash = cash - v_price where user_id = v_uid;
  insert into public.roster_slots (user_id, slot, player_id) values (v_uid, p_slot, p_player);
  insert into public.transactions (user_id, type, player_id, amount) values (v_uid, 'buy', p_player, v_price);
end;
$$;

-- Venda ao mercado não pode atropelar um lance aberto
create or replace function public.sell_player(p_slot text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_player uuid;
  v_price  integer;
begin
  if v_uid is null then raise exception 'Faça login para vender.'; end if;

  select player_id into v_player from public.roster_slots where user_id = v_uid and slot = p_slot for update;
  if not found then raise exception 'Essa vaga está vazia.'; end if;
  if exists (select 1 from public.bids where player_id = v_player and status = 'open') then
    raise exception 'Há um lance aberto por esse jogador. Responda ao lance antes de vender.';
  end if;

  select price into v_price from public.players where id = v_player;

  delete from public.roster_slots where user_id = v_uid and slot = p_slot;
  update public.wallets set cash = cash + v_price where user_id = v_uid;
  insert into public.transactions (user_id, type, player_id, amount) values (v_uid, 'sell', v_player, v_price);
end;
$$;

revoke all on function public.place_bid(uuid, integer, text) from public;
revoke all on function public.respond_bid(uuid, boolean) from public;
revoke all on function public.cancel_bid(uuid) from public;
revoke all on function public.expire_open_bids() from public;
grant execute on function public.place_bid(uuid, integer, text) to authenticated;
grant execute on function public.respond_bid(uuid, boolean) to authenticated;
grant execute on function public.cancel_bid(uuid) to authenticated;
grant execute on function public.expire_open_bids() to authenticated;
