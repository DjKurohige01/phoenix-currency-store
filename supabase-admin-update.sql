-- ============================================================================
-- PHOENIX STORE — ATUALIZAÇÃO DO SUPABASE PARA O PAINEL ADMIN DEDICADO (admin.html)
-- ============================================================================
-- Como usar:
-- 1. Acesse o SQL Editor do seu projeto no Supabase:
--    https://supabase.com/dashboard/project/vzwuhkjspssqbstblloa/sql/new
-- 2. Cole este script completo e clique em "Run".
-- ============================================================================

-- 1. Tabela de Jogos & Ligas (gerenciada pelo Admin)
create table if not exists public.games (
  id text primary key check (char_length(id) <= 40),
  name text not null check (char_length(name) <= 80),
  short_name text not null check (char_length(short_name) <= 40),
  tag text default 'ATIVO' check (char_length(tag) <= 30),
  status text not null default 'ativo' check (status in ('ativo', 'em_breve')),
  description text default '' check (char_length(description) <= 300),
  leagues jsonb not null default '[]'::jsonb,
  icon_file text default null,
  banner_active boolean not null default true,
  banner_image text default '',
  banner_subtitle text default '',
  banner_position text default 'object-top',
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.games
  add column if not exists banner_active boolean not null default true,
  add column if not exists banner_image text default '',
  add column if not exists banner_subtitle text default '',
  add column if not exists banner_position text default 'object-top';

alter table public.games enable row level security;

drop policy if exists "games_public_select" on public.games;
create policy "games_public_select"
  on public.games for select
  using (true);

drop policy if exists "games_admin_all" on public.games;
create policy "games_admin_all"
  on public.games for all
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

-- 2. Garante colunas extras em public.products para destaques e presets rápidos
alter table public.products
  add column if not exists highlights jsonb not null default '[]'::jsonb,
  add column if not exists quick_presets jsonb not null default '[1,5,10]'::jsonb;

-- 3. Permite que a loja pública (sem login) registre pedidos enviados para o WhatsApp
--    no Relatório de Vendas, travado em payment_status='pending' e delivery_status='awaiting_payment'
drop policy if exists "orders_anon_insert_whatsapp" on public.orders;
create policy "orders_anon_insert_whatsapp"
  on public.orders for insert
  to anon, authenticated
  with check (
    payment_status = 'pending'
    and delivery_status = 'awaiting_payment'
    and char_length(order_code) between 4 and 30
    and char_length(client_ign) between 1 and 60
  );

-- 4. Popula os jogos iniciais caso a tabela esteja vazia
insert into public.games (id, name, short_name, tag, status, description, leagues, icon_file, sort_order)
values
  (
    'poe2',
    'Path of Exile 2',
    'PoE 2',
    'EM ALTA',
    'ativo',
    'Divine Orbs, Exalted Orbs, Gold, Itens Endgame e Services de Leveling/Boost no PoE 2.',
    '[{"id":"poe2-league","name":"Liga Atual — Softcore","badge":"Principal"},{"id":"poe2-hc","name":"Liga Atual — Hardcore","badge":"HC"},{"id":"poe2-standard","name":"Standard (Early Access)","badge":"Permanente"}]'::jsonb,
    'poe2-divine.png',
    1
  ),
  (
    'poe1',
    'Path of Exile 1',
    'PoE 1',
    'CLÁSSICO',
    'ativo',
    'Divine Orbs, Chaos Orbs, Mirror of Kalandra, Uniques T0 e Services de Carry & Leveling.',
    '[{"id":"poe1-league","name":"Liga Atual — Softcore","badge":"Principal"},{"id":"poe1-hc","name":"Liga Atual — Hardcore","badge":"HC"},{"id":"poe1-standard","name":"Standard — Softcore","badge":"Permanente"}]'::jsonb,
    'poe1-divine.png',
    2
  ),
  (
    'diablo4',
    'Diablo IV',
    'Diablo IV',
    'EM BREVE',
    'em_breve',
    'Gold, Boss Mats, Runes, Duriel/Andariel Carries e Power Leveling 1-60 + Paragon.',
    '[{"id":"d4-seasonal","name":"Seasonal Softcore","badge":"Temporada"},{"id":"d4-eternal","name":"Eternal Realm","badge":"Permanente"}]'::jsonb,
    null,
    3
  ),
  (
    'last_epoch',
    'Last Epoch',
    'Last Epoch',
    'EM BREVE',
    'em_breve',
    'Gold, Ciclo Atual, Monolith Corruption Boost e Leveling.',
    '[{"id":"le-cycle","name":"Cycle — Merchant''s Guild","badge":"Temporada"},{"id":"le-legacy","name":"Legacy","badge":"Permanente"}]'::jsonb,
    null,
    4
  )
on conflict (id) do nothing;

-- 5. Atualiza regra de novos usuários para reconhecer os e-mails de Administrador
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text := 'client';
begin
  if lower(coalesce(new.email, '')) in ('dennerinfo@gmail.com', 'rafa.ubberalles1@gmail.com') then
    assigned_role := 'admin';
  end if;

  insert into public.profiles (id, email, full_name, ign_default, whatsapp, role)
  values (
    new.id,
    left(coalesce(new.email, ''), 100),
    left(coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Administrador'), 60),
    left(coalesce(new.raw_user_meta_data->>'ign_default', ''), 60),
    left(coalesce(new.raw_user_meta_data->>'whatsapp', ''), 30),
    assigned_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

update public.profiles
set role = 'admin'
where lower(email) in ('dennerinfo@gmail.com', 'rafa.ubberalles1@gmail.com');

-- 6. Configurações dinâmicas da loja (Pop-up de Desconto, Cupons e Settings)
create table if not exists public.store_config (
  key text primary key check (char_length(key) <= 60),
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.store_config enable row level security;

drop policy if exists "store_config_public_select" on public.store_config;
create policy "store_config_public_select"
  on public.store_config for select
  using (true);

drop policy if exists "store_config_admin_all" on public.store_config;
create policy "store_config_admin_all"
  on public.store_config for all
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

