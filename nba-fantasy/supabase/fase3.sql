-- Fantasy NBA | Fase 3: elenco e mercado
-- Rode no SQL Editor do Supabase (depois do schema.sql e do fase2.sql).

create table public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  cash    integer not null default 37500 check (cash >= 0)
);

create table public.roster_slots (
  user_id   uuid not null references public.profiles (id) on delete cascade,
  slot      text not null check (slot in ('PG', 'SG', 'SF', 'PF', 'C', 'SIXTH')),
  player_id uuid not null references public.players (id),
  primary key (user_id, slot),
  unique (player_id)  -- um jogador só pode ter um dono
);

create table public.transactions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null check (type in ('buy', 'sell')),
  player_id  uuid not null references public.players (id),
  amount     integer not null,
  created_at timestamptz not null default now()
);

alter table public.wallets enable row level security;
alter table public.roster_slots enable row level security;
alter table public.transactions enable row level security;

-- Os dois enxergam caixa e elencos um do outro; ninguém escreve direto (só pelas funções abaixo)
create policy "wallets_select" on public.wallets for select to authenticated using (true);
create policy "roster_slots_select" on public.roster_slots for select to authenticated using (true);
create policy "transactions_select_own" on public.transactions for select to authenticated using (user_id = auth.uid());

-- Toda conta nova ganha a carteira inicial
create or replace function public.handle_new_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wallets (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_profile_created
  after insert on public.profiles
  for each row execute function public.handle_new_profile();

insert into public.wallets (user_id) select id from public.profiles on conflict do nothing;

-- Compra de jogador livre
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

  select cash into v_cash from public.wallets where user_id = v_uid for update;
  if v_cash is null or v_cash < v_price then raise exception 'Caixa insuficiente.'; end if;

  update public.wallets set cash = cash - v_price where user_id = v_uid;
  insert into public.roster_slots (user_id, slot, player_id) values (v_uid, p_slot, p_player);
  insert into public.transactions (user_id, type, player_id, amount) values (v_uid, 'buy', p_player, v_price);
end;
$$;

-- Venda pelo preço atual do jogador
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

  select price into v_price from public.players where id = v_player;

  delete from public.roster_slots where user_id = v_uid and slot = p_slot;
  update public.wallets set cash = cash + v_price where user_id = v_uid;
  insert into public.transactions (user_id, type, player_id, amount) values (v_uid, 'sell', v_player, v_price);
end;
$$;

revoke all on function public.buy_player(uuid, text) from public;
revoke all on function public.sell_player(text) from public;
grant execute on function public.buy_player(uuid, text) to authenticated;
grant execute on function public.sell_player(text) to authenticated;
