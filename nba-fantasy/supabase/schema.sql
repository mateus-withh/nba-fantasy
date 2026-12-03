-- Fantasy NBA | Fase 1: perfis, papéis e segurança
-- Rode este arquivo inteiro no SQL Editor do Supabase (projeto novo).

create type public.app_role as enum ('admin', 'user');

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role         public.app_role not null default 'user',
  created_at   timestamptz not null default now()
);

-- Função usada pelas regras de segurança das próximas fases
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

alter table public.profiles enable row level security;

-- Os dois usuários enxergam todos os perfis (precisam ver o adversário)
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

-- Cada um edita só o próprio perfil e não pode mudar o próprio papel
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()));

-- Cria o perfil automaticamente quando um usuário é criado no Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Perfis para usuários que já existam antes de rodar este arquivo
insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- Depois de criar os dois usuários, defina o admin (troque o e-mail):
-- update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'SEU_EMAIL_AQUI');
