-- VOLTI · esquema do banco (Supabase / Postgres)
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > colar > Run.

create extension if not exists pgcrypto;

-- Perfis (1 por usuário do Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  cpf text not null default '',
  birth date,
  phone text not null default '',
  uf text not null default '',
  cep text not null default '',
  city text not null default '',
  street text not null default '',
  number text not null default '',
  district text not null default '',
  role text not null default 'client' check (role in ('client','ghost')),
  created_at timestamptz not null default now()
);

-- Configurações (linha única id = 1)
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  pix_key text not null default '',
  pix_name text not null default 'VOLTI',
  cancel_fee_pct numeric not null default 10,
  delivery_days int not null default 5,
  spa_auth text not null default '',
  models jsonb not null default '[
    {"id":"ip15","name":"iPhone 15 · 128 GB","price":4599,"photo":"/img/iphone-azul.webp"},
    {"id":"ip16","name":"iPhone 16 · 128 GB","price":5499,"photo":"/img/iphone-azul.webp"},
    {"id":"ip16p","name":"iPhone 16 Pro · 256 GB","price":7999,"photo":"/img/iphone-titanio.webp"},
    {"id":"ip17pm","name":"iPhone 17 Pro Max · 256 GB","price":11499,"photo":"/img/iphone-preto.webp"}
  ]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

-- Planos
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  model_id text not null,
  model text not null,
  price numeric not null check (price > 0),
  freq text not null check (freq in ('d','s','m')),
  n int not null check (n > 0),
  installment numeric not null,
  status text not null default 'ativo' check (status in ('ativo','cancelamento','cancelado','entregue')),
  delivered_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists plans_user on public.plans(user_id);

-- Pagamentos
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric not null check (amount > 0),
  method text not null default 'pix' check (method in ('pix','boleto','cartao','manual','sorteio')),
  status text not null default 'pendente' check (status in ('pendente','confirmado','recusado','expirado')),
  gateway_order_id text,
  pix_qr_code text,
  pix_qr_url text,
  boleto_url text,
  boleto_line text,
  checkout_url text,
  expires_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists payments_plan on public.payments(plan_id);
create index if not exists payments_user on public.payments(user_id);
create unique index if not exists payments_order on public.payments(gateway_order_id) where gateway_order_id is not null;

-- Pedidos de reembolso
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  paid numeric not null,
  fee numeric not null,
  amount numeric not null,
  within7 boolean not null,
  pix_key text not null,
  status text not null default 'pendente' check (status in ('pendente','pago','recusado')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- Sorteios do mês
create table if not exists public.draws (
  month text primary key,           -- '2027-01'
  plan_id uuid not null references public.plans(id),
  user_id uuid not null references public.profiles(id),
  user_name text not null,
  model text not null,
  prize numeric not null,
  participants int not null,
  created_at timestamptz not null default now()
);

-- Ghost?
create or replace function public.is_ghost() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'ghost');
$$;

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, cpf, phone, uf, cep, city, street, number, district, birth)
  values (
    new.id, coalesce(new.email,''),
    coalesce(new.raw_user_meta_data->>'name',''),
    coalesce(new.raw_user_meta_data->>'cpf',''),
    coalesce(new.raw_user_meta_data->>'phone',''),
    upper(coalesce(new.raw_user_meta_data->>'uf','')),
    coalesce(new.raw_user_meta_data->>'cep',''),
    coalesce(new.raw_user_meta_data->>'city',''),
    coalesce(new.raw_user_meta_data->>'street',''),
    coalesce(new.raw_user_meta_data->>'number',''),
    coalesce(new.raw_user_meta_data->>'district',''),
    nullif(new.raw_user_meta_data->>'birth','')::date
  );
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Segurança (RLS): cliente vê só o que é dele; Ghost vê tudo.
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.plans enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.draws enable row level security;

drop policy if exists "perfil: dono ou ghost lê" on public.profiles;
create policy "perfil: dono ou ghost lê" on public.profiles for select using (id = auth.uid() or public.is_ghost());

drop policy if exists "settings: todos leem" on public.settings;
create policy "settings: todos leem" on public.settings for select using (true);
drop policy if exists "settings: ghost altera" on public.settings;
create policy "settings: ghost altera" on public.settings for update using (public.is_ghost());

drop policy if exists "plans: dono ou ghost lê" on public.plans;
create policy "plans: dono ou ghost lê" on public.plans for select using (user_id = auth.uid() or public.is_ghost());
drop policy if exists "plans: ghost altera" on public.plans;
create policy "plans: ghost altera" on public.plans for update using (public.is_ghost());

drop policy if exists "payments: dono ou ghost lê" on public.payments;
create policy "payments: dono ou ghost lê" on public.payments for select using (user_id = auth.uid() or public.is_ghost());
drop policy if exists "payments: ghost altera" on public.payments;
create policy "payments: ghost altera" on public.payments for update using (public.is_ghost());

drop policy if exists "refunds: dono ou ghost lê" on public.refunds;
create policy "refunds: dono ou ghost lê" on public.refunds for select using (user_id = auth.uid() or public.is_ghost());
drop policy if exists "refunds: ghost altera" on public.refunds;
create policy "refunds: ghost altera" on public.refunds for update using (public.is_ghost());

drop policy if exists "draws: todos logados leem" on public.draws;
create policy "draws: todos logados leem" on public.draws for select using (auth.uid() is not null);

-- Inserções de planos, pagamentos, reembolsos e sorteios são feitas só pelo servidor
-- (rotas /api com a chave service_role), que confere preço, valores e permissões.

-- Permissões das tabelas (projetos novos do Supabase não liberam sozinhos).
-- O RLS acima continua decidindo QUAIS linhas cada um vê.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.settings to anon;
grant select on all tables in schema public to authenticated;
grant update on public.settings, public.plans, public.payments, public.refunds to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.is_ghost() to anon, authenticated, service_role;

-- Fotos dos aparelhos (o Ghost envia pelo painel)
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true) on conflict (id) do nothing;
drop policy if exists "fotos: ghost envia" on storage.objects;
create policy "fotos: ghost envia" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.is_ghost());
drop policy if exists "fotos: ghost troca" on storage.objects;
create policy "fotos: ghost troca" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.is_ghost());

-- Para transformar sua conta em Ghost depois de se cadastrar no site:
-- update public.profiles set role = 'ghost' where email = 'SEU-EMAIL-AQUI';
