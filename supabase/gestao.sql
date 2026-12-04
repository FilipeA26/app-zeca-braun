-- v9 · Gestão da barbearia (migração `gestao_caixa_vendas`, aplicada em 04/12/2026 no projeto jgknsoykexicndmknfoi).
-- Referência para o app. NÃO reaplicar: já está no banco. Também aplicadas na v8: `avaliacoes_favoritos`
-- (reviews, review(), business_ratings, favorites) e as políticas de Storage `midia_*`.

-- ── Cadastros financeiros ──
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  fee_pct numeric(5,2) not null default 0 check (fee_pct between 0 and 100),
  position int not null default 0,
  active boolean not null default true
);

alter table public.staff
  add column commission_service_pct numeric(5,2) not null default 0,   -- 0..100
  add column commission_product_pct numeric(5,2) not null default 0;   -- 0..100
alter table public.profiles add column birthdate date;
alter table public.appointments add column arrived_at timestamptz;     -- "cliente chegou" (mark_arrived)

-- ── Produtos e estoque ──
create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, category text,
  price numeric(10,2) not null check (price >= 0), cost numeric(10,2),
  stock int not null default 0,          -- mantido pelo gatilho de stock_moves: não escrever direto
  min_stock int not null default 0, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('entrada','saida','venda','ajuste')),
  qty int not null check (qty <> 0),     -- positivo entra, negativo sai
  unit_cost numeric(10,2), note text, order_id uuid,
  created_by uuid default auth.uid(),    -- operador
  created_at timestamptz not null default now()
);
-- gatilho stock_moves_apply: products.stock += qty

-- ── Caixa ──
create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  opened_at timestamptz not null default now(),
  opened_by uuid default auth.uid(),     -- operador que abriu
  opening_amount numeric(10,2) not null default 0,
  closed_at timestamptz, closed_by uuid, counted_amount numeric(10,2), note text
);
-- índice único: um caixa aberto (closed_at is null) por negócio+unidade
create table public.cash_moves (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  cash_session_id uuid not null references public.cash_sessions(id) on delete cascade,
  kind text not null check (kind in ('suprimento','sangria')),
  amount numeric(10,2) not null check (amount > 0), description text,
  created_by uuid default auth.uid(),    -- operador
  created_at timestamptz not null default now()
);

-- ── Comandas ──
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  appointment_id uuid unique references public.appointments(id) on delete set null,  -- nulo = venda avulsa
  customer_id uuid references auth.users(id) on delete set null,
  customer_name text, customer_phone text,
  staff_id uuid references public.staff(id) on delete set null,   -- colaborador da comanda (gorjeta vai para ele)
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  discount numeric(10,2) not null default 0, tip numeric(10,2) not null default 0,
  subtotal numeric(10,2) not null default 0, total numeric(10,2) not null default 0, fees numeric(10,2) not null default 0,
  -- subtotal/total/fees são gravados por close_order; antes disso calcule na tela a partir dos itens
  cash_session_id uuid references public.cash_sessions(id) on delete set null,
  number int generated always as identity,   -- nº da comanda
  closed_at timestamptz,
  created_by uuid default auth.uid(),        -- operador
  created_at timestamptz not null default now()
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind text not null check (kind in ('servico','produto')),
  service_id uuid references public.services(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  name text not null, qty int not null default 1 check (qty > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  -- preço: serviço = services.price (pode ser nulo = "Consultar": a tela pede o valor, nunca inventa);
  -- produto = products.price. O agendamento só guarda appointments.price (soma) e service_ids/service_names.
  staff_id uuid references public.staff(id) on delete set null,   -- nulo = staff da comanda
  commission_pct numeric(5,2) not null default 0,                  -- congelado por close_order
  created_at timestamptz not null default now()
);
create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  method_id uuid references public.payment_methods(id) on delete set null,
  method_name text not null, amount numeric(10,2) not null check (amount > 0),
  fee_pct numeric(5,2) not null default 0,   -- copie de payment_methods.fee_pct ao lançar
  created_at timestamptz not null default now()
);

-- ── Despesas e comissões pagas (só dono) ──
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  description text not null, category text, supplier text,
  amount numeric(10,2) not null check (amount > 0),
  due_date date not null default current_date, paid_at timestamptz, method_name text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create table public.commission_payouts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  kind text not null check (kind in ('vale','pagamento')),
  amount numeric(10,2) not null check (amount > 0), note text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

-- ── RLS ──
-- leitura: membros (dono/equipe). Escrita (insert/update) de membros: cash_sessions, cash_moves, orders,
-- order_items, order_payments, stock_moves. Delete de itens/pagamentos só com a comanda 'open'.
-- Só dono (all): payment_methods, products, expenses, commission_payouts. payment_methods ativos: leitura pública.
-- Gatilho orders_guard: comanda 'paid' não pode ser alterada (ORDER_CLOSED) — use reopen_order.

-- ── RPCs ──
-- close_order(p_order uuid) returns orders
--   subtotal = Σ qty*unit_price; total = max(subtotal - discount, 0) + tip; fees = Σ round(amount*fee_pct/100, 2)
--   erros: ORDER_NOT_FOUND, ORDER_NOT_OPEN, ORDER_EMPTY, PAYMENT_MISSING (pagamentos < total)
--   congela commission_pct (serviço/produto do staff do item ou da comanda), lança stock_moves 'venda',
--   liga ao caixa aberto da unidade (ou caixa sem unidade), appointment → 'done'.
-- reopen_order(p_order uuid)  só dono; devolve estoque ('ajuste'), status → 'open'. Erro ORDER_NOT_PAID.
-- mark_arrived(p_id uuid, p_arrived boolean default true)  appointments.arrived_at = now() | null
-- set_appointment_status(p_id uuid, p_status 'confirmed'|'done'|'no_show')  (já existia)
-- business_customers(p_business uuid) returns table(customer_id, name, phone, visits, no_shows,
--   last_visit, next_visit, spent, birthdate)
-- Realtime: orders, cash_moves.
