create extension if not exists "pgcrypto";

create table if not exists shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  address text,
  phone text,
  created_at timestamptz default now()
);

create table if not exists shop_users (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null,
  email text,
  role text not null default 'staff',
  created_at timestamptz default now(),
  unique (shop_id, user_id)
);

create table if not exists customers (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  phone text,
  credit_balance numeric default 0,
  created_at timestamptz default now()
);

create table if not exists products (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  brand text,
  category text,
  purchase_price numeric not null,
  selling_price numeric not null,
  stock_quantity integer default 0,
  barcode text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists sales (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  invoice_number text not null,
  customer_id bigint references customers(id) on delete set null,
  total_amount numeric not null,
  discount numeric default 0,
  payment_method text not null,
  profit numeric default 0,
  created_at timestamptz default now()
);

create table if not exists sale_items (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  sale_id bigint not null references sales(id) on delete cascade,
  product_id bigint not null references products(id) on delete restrict,
  quantity integer not null,
  price numeric not null,
  total numeric not null,
  profit numeric default 0,
  created_at timestamptz default now()
);

create table if not exists expenses (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  category text not null,
  amount numeric not null,
  description text,
  date date not null,
  created_at timestamptz default now()
);

create table if not exists settings (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  key text not null,
  value text not null,
  unique (shop_id, key)
);

create index if not exists idx_shop_users_shop_id on shop_users(shop_id);
create index if not exists idx_customers_shop_id on customers(shop_id);
create index if not exists idx_products_shop_id on products(shop_id);
create index if not exists idx_sales_shop_id on sales(shop_id);
create index if not exists idx_sale_items_shop_id on sale_items(shop_id);
create index if not exists idx_expenses_shop_id on expenses(shop_id);
create index if not exists idx_settings_shop_id on settings(shop_id);

alter table shops enable row level security;
alter table shop_users enable row level security;
alter table customers enable row level security;
alter table products enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table expenses enable row level security;
alter table settings enable row level security;

create policy "shops_select" on shops
  for select
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from shop_users su
      where su.shop_id = shops.id and su.user_id = auth.uid()
    )
  );

create policy "shops_insert" on shops
  for insert
  with check (owner_id = auth.uid());

create policy "shops_update" on shops
  for update
  using (exists (
    select 1 from shop_users su
    where su.shop_id = shops.id and su.user_id = auth.uid() and su.role = 'admin'
  ));

create policy "shop_users_select" on shop_users
  for select
  using (user_id = auth.uid());

create policy "shop_users_insert" on shop_users
  for insert
  with check (false);

create policy "shop_users_update" on shop_users
  for update
  using (false);

create policy "shop_users_delete" on shop_users
  for delete
  using (false);

create policy "customers_rw" on customers
  for all
  using (exists (
    select 1 from shop_users su
    where su.shop_id = customers.shop_id and su.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from shop_users su
    where su.shop_id = customers.shop_id and su.user_id = auth.uid()
  ));

create policy "products_rw" on products
  for all
  using (exists (
    select 1 from shop_users su
    where su.shop_id = products.shop_id and su.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from shop_users su
    where su.shop_id = products.shop_id and su.user_id = auth.uid()
  ));

create policy "sales_rw" on sales
  for all
  using (exists (
    select 1 from shop_users su
    where su.shop_id = sales.shop_id and su.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from shop_users su
    where su.shop_id = sales.shop_id and su.user_id = auth.uid()
  ));

create policy "sale_items_rw" on sale_items
  for all
  using (exists (
    select 1 from shop_users su
    where su.shop_id = sale_items.shop_id and su.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from shop_users su
    where su.shop_id = sale_items.shop_id and su.user_id = auth.uid()
  ));

create policy "expenses_rw" on expenses
  for all
  using (exists (
    select 1 from shop_users su
    where su.shop_id = expenses.shop_id and su.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from shop_users su
    where su.shop_id = expenses.shop_id and su.user_id = auth.uid()
  ));

create policy "settings_rw_admin" on settings
  for all
  using (exists (
    select 1 from shop_users su
    where su.shop_id = settings.shop_id and su.user_id = auth.uid() and su.role = 'admin'
  ))
  with check (exists (
    select 1 from shop_users su
    where su.shop_id = settings.shop_id and su.user_id = auth.uid() and su.role = 'admin'
  ));
