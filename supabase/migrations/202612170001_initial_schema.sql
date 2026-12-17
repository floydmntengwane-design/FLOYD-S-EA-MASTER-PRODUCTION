create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('master_admin', 'customer');
create type public.license_status as enum ('pending', 'active', 'suspended', 'revoked', 'expired');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded', 'manual_review');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.mentor_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_name text not null default 'FLOYD''S EA',
  mentor_id text not null unique default '7287',
  user_id uuid unique references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.ea_products (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  strategy_briefing text not null default '',
  price_zar numeric(10,2) check (price_zar is null or price_zar >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ea_versions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.ea_products(id) on delete cascade,
  version text not null,
  platform text not null check (platform in ('MT4', 'MT5')),
  release_notes text not null default '',
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, version, platform)
);
create unique index ea_versions_one_current_per_platform
  on public.ea_versions(product_id, platform) where is_current;

create table public.ea_files (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.ea_versions(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  file_kind text not null check (file_kind in ('source', 'compiled')),
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  customer_reference text not null unique,
  access_status text not null default 'unpaid' check (access_status in ('unpaid', 'active', 'suspended')),
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  payment_reference text not null unique,
  purpose text not null check (purpose in ('platform_access', 'ea_product')),
  amount_zar numeric(10,2) not null check (amount_zar > 0),
  status public.payment_status not null default 'pending',
  provider text not null default 'manual_whatsapp',
  provider_payment_id text unique,
  verified_at timestamptz,
  verified_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.licences (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  product_id uuid not null references public.ea_products(id) on delete restrict,
  platform text not null check (platform in ('MT4', 'MT5')),
  trading_account_number text,
  licence_key text not null unique,
  status public.license_status not null default 'pending',
  expires_at timestamptz,
  is_lifetime boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_lifetime and expires_at is null) or (not is_lifetime and expires_at is not null))
);

create table public.licence_activations (
  id uuid primary key default gen_random_uuid(),
  licence_id uuid not null references public.licences(id) on delete cascade,
  trading_account_number text,
  platform text not null check (platform in ('MT4', 'MT5')),
  event text not null check (event in ('requested', 'activated', 'validated', 'rejected', 'suspended', 'revoked', 'expired')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.platform_links (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  url text not null,
  description text not null default '',
  image_url text,
  display_order integer not null default 0,
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.signals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  symbol text,
  published_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

grant select on
  public.profiles, public.user_roles, public.mentor_accounts, public.ea_products,
  public.ea_versions, public.ea_files, public.customers, public.payments,
  public.licences, public.licence_activations, public.platform_links,
  public.support_tickets, public.signals, public.audit_logs
to authenticated;
grant select on public.ea_products, public.ea_versions, public.platform_links, public.signals to anon;
grant insert, update, delete on
  public.profiles, public.user_roles, public.mentor_accounts, public.ea_products,
  public.ea_versions, public.ea_files, public.customers, public.payments,
  public.licences, public.licence_activations, public.platform_links,
  public.support_tickets, public.signals, public.audit_logs
to authenticated;
grant all on
  public.profiles, public.user_roles, public.mentor_accounts, public.ea_products,
  public.ea_versions, public.ea_files, public.customers, public.payments,
  public.licences, public.licence_activations, public.platform_links,
  public.support_tickets, public.signals, public.audit_logs
to service_role;
grant usage, select on sequence public.audit_logs_id_seq to authenticated;
grant usage, select on sequence public.audit_logs_id_seq to service_role;
revoke insert, delete on public.licences from authenticated;
grant update on public.licences to authenticated;
revoke insert, update, delete on public.payments, public.licence_activations, public.audit_logs from authenticated;
revoke usage, select on sequence public.audit_logs_id_seq from authenticated;

create index payments_customer_status_idx on public.payments(customer_id, status);
create unique index payments_one_pending_manual_per_customer
  on public.payments(customer_id)
  where purpose = 'platform_access' and provider = 'manual_whatsapp' and status = 'pending';
create index licences_customer_idx on public.licences(customer_id, created_at desc);
create index licences_product_status_idx on public.licences(product_id, status);
create index activations_licence_idx on public.licence_activations(licence_id, created_at desc);
create index support_customer_idx on public.support_tickets(customer_id, updated_at desc);
create index signals_published_idx on public.signals(published_at desc) where published_at is not null;
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create or replace function public.is_master_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'master_admin'
  );
$$;

create or replace function public.set_current_ea_version(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.ea_versions%rowtype;
begin
  if not public.is_master_admin() then
    raise exception 'Master administrator access required';
  end if;
  select * into target from public.ea_versions where id = p_version_id for update;
  if not found then
    raise exception 'EA version not found';
  end if;
  update public.ea_versions
  set is_current = false
  where product_id = target.product_id and platform = target.platform and is_current;
  update public.ea_versions set is_current = true where id = target.id;
end;
$$;
revoke all on function public.set_current_ea_version(uuid) from public, anon;
grant execute on function public.set_current_ea_version(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_customer_reference text;
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  );

  insert into public.user_roles (user_id, role) values (new.id, 'customer');

  new_customer_reference := 'FLOYD-' || upper(encode(extensions.gen_random_bytes(6), 'hex'));
  insert into public.customers (user_id, customer_reference)
  values (new.id, new_customer_reference);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.mentor_accounts enable row level security;
alter table public.ea_products enable row level security;
alter table public.ea_versions enable row level security;
alter table public.ea_files enable row level security;
alter table public.customers enable row level security;
alter table public.payments enable row level security;
alter table public.licences enable row level security;
alter table public.licence_activations enable row level security;
alter table public.platform_links enable row level security;
alter table public.support_tickets enable row level security;
alter table public.signals enable row level security;
alter table public.audit_logs enable row level security;

create policy "Profiles readable by owner and admin" on public.profiles for select
  using (id = (select auth.uid()) or public.is_master_admin());
create policy "Profiles editable by owner and admin" on public.profiles for update
  using (id = (select auth.uid()) or public.is_master_admin())
  with check (id = (select auth.uid()) or public.is_master_admin());
create policy "Admins manage profiles" on public.profiles for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Users read own roles" on public.user_roles for select
  using (user_id = (select auth.uid()) or public.is_master_admin());
create policy "Admins manage roles" on public.user_roles for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Admins manage mentor accounts" on public.mentor_accounts for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Active EA products are public" on public.ea_products for select
  using (is_active or public.is_master_admin());
create policy "Admins manage EA products" on public.ea_products for all
  using (public.is_master_admin()) with check (public.is_master_admin());
create policy "Public read versions for active products" on public.ea_versions for select
  using (public.is_master_admin() or exists (
    select 1 from public.ea_products p where p.id = product_id and p.is_active
  ));
create policy "Admins manage EA versions" on public.ea_versions for all
  using (public.is_master_admin()) with check (public.is_master_admin());
create policy "Admins manage EA files" on public.ea_files for all
  using (public.is_master_admin()) with check (public.is_master_admin());
create policy "Customers read files for active licences" on public.ea_files for select
  using (
    file_kind = 'compiled' and exists (
      select 1 from public.ea_versions v
      join public.licences l on l.product_id = v.product_id
      join public.customers c on c.id = l.customer_id
      where v.id = version_id
        and v.platform = l.platform
        and c.user_id = (select auth.uid())
        and c.access_status = 'active'
        and l.status = 'active'
        and (l.is_lifetime or l.expires_at is null or l.expires_at > now())
    )
  );

create policy "Customers read own customer record" on public.customers for select
  using (user_id = (select auth.uid()) or public.is_master_admin());
create policy "Admins manage customers" on public.customers for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Customers read own payments" on public.payments for select
  using (exists (
    select 1 from public.customers c where c.id = customer_id and c.user_id = (select auth.uid())
  ) or public.is_master_admin());
create policy "Admins read payments" on public.payments for select
  using (public.is_master_admin());

create policy "Customers read own licences" on public.licences for select
  using (exists (
    select 1 from public.customers c where c.id = customer_id and c.user_id = (select auth.uid())
  ) or public.is_master_admin());
create policy "Admins read all licences" on public.licences for select
  using (public.is_master_admin());
create policy "Admins update licences" on public.licences for update
  using (public.is_master_admin()) with check (public.is_master_admin());
create policy "Customers read own activation history" on public.licence_activations for select
  using (exists (
    select 1 from public.licences l
    join public.customers c on c.id = l.customer_id
    where l.id = licence_id and c.user_id = (select auth.uid())
  ) or public.is_master_admin());
create policy "Admins read activation history" on public.licence_activations for select
  using (public.is_master_admin());

create policy "Published links are public" on public.platform_links for select
  using (is_published or public.is_master_admin());
create policy "Admins manage platform links" on public.platform_links for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Customers manage own support tickets" on public.support_tickets for select
  using (exists (
    select 1 from public.customers c where c.id = customer_id and c.user_id = (select auth.uid())
  ) or public.is_master_admin());
create policy "Customers create own support tickets" on public.support_tickets for insert
  with check (exists (
    select 1 from public.customers c where c.id = customer_id and c.user_id = (select auth.uid())
  ));
create policy "Admins manage support tickets" on public.support_tickets for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Published signals are public" on public.signals for select
  using (published_at is not null and published_at <= now() or public.is_master_admin());
create policy "Admins manage signals" on public.signals for all
  using (public.is_master_admin()) with check (public.is_master_admin());

create policy "Admins read audit logs" on public.audit_logs for select
  using (public.is_master_admin());
create or replace function public.complete_payment(
  p_payment_reference text,
  p_provider_payment_id text,
  p_amount numeric,
  p_verified_by uuid,
  p_manual boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.payments%rowtype;
begin
  select * into target from public.payments
  where payment_reference = p_payment_reference for update;
  if not found or target.amount_zar <> p_amount then
    raise exception 'Payment reference or amount mismatch';
  end if;
  if target.status = 'paid' then
    return;
  end if;
  if target.status not in ('pending', 'manual_review') then
    raise exception 'Payment is not awaiting verification';
  end if;
  if p_manual and p_verified_by is null then
    raise exception 'Manual verification requires an administrator';
  end if;
  if p_manual and not exists (
    select 1 from public.user_roles
    where user_id = p_verified_by and role = 'master_admin'
  ) then
    raise exception 'Manual verification requires a master administrator';
  end if;

  update public.payments
  set status = 'paid',
      provider_payment_id = p_provider_payment_id,
      verified_at = now(),
      verified_by = p_verified_by
  where id = target.id;

  if target.purpose = 'platform_access' then
    update public.customers set access_status = 'active' where id = target.customer_id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_verified_by,
    case when p_manual then 'payment.manually_verified' else 'payment.verified' end,
    'payment',
    target.id::text,
    jsonb_build_object('provider', target.provider)
  );
end;
$$;
revoke all on function public.complete_payment(text, text, numeric, uuid, boolean) from public, anon, authenticated;
grant execute on function public.complete_payment(text, text, numeric, uuid, boolean) to service_role;

create or replace function public.create_licence_for_customer(
  p_customer_id uuid,
  p_product_id uuid,
  p_platform text,
  p_trading_account_number text,
  p_licence_key text,
  p_is_lifetime boolean,
  p_expires_at timestamptz,
  p_created_by uuid
)
returns public.licences
language plpgsql
security definer
set search_path = ''
as $$
declare
  created public.licences%rowtype;
begin
  if not exists (
    select 1 from public.user_roles
    where user_id = p_created_by and role = 'master_admin'
  ) then
    raise exception 'Master administrator access required';
  end if;
  if p_platform not in ('MT4', 'MT5') then
    raise exception 'Unsupported trading platform';
  end if;
  if (p_is_lifetime and p_expires_at is not null)
     or (not p_is_lifetime and (p_expires_at is null or p_expires_at <= now())) then
    raise exception 'Invalid licence expiry';
  end if;
  if not exists (
    select 1 from public.customers
    where id = p_customer_id and access_status = 'active'
  ) then
    raise exception 'Customer must have verified platform access';
  end if;
  if not exists (
    select 1 from public.ea_products
    where id = p_product_id and is_active
  ) then
    raise exception 'EA product is unavailable';
  end if;

  insert into public.licences (
    customer_id, product_id, platform, trading_account_number, licence_key,
    status, is_lifetime, expires_at, created_by
  ) values (
    p_customer_id, p_product_id, p_platform, p_trading_account_number, p_licence_key,
    'pending', p_is_lifetime, p_expires_at, p_created_by
  ) returning * into created;

  insert into public.licence_activations (
    licence_id, platform, trading_account_number, event, details
  ) values (
    created.id, p_platform, p_trading_account_number, 'requested',
    jsonb_build_object('assigned_by', p_created_by, 'activation_status', 'awaiting_administrator_activation')
  );
  return created;
end;
$$;
revoke all on function public.create_licence_for_customer(uuid, uuid, text, text, text, boolean, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.create_licence_for_customer(uuid, uuid, text, text, text, boolean, timestamptz, uuid) to service_role;

create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  entity_key text;
  actor uuid;
begin
  entity_key := coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id');
  actor := coalesce(
    (select auth.uid()),
    nullif(to_jsonb(new) ->> 'created_by', '')::uuid,
    nullif(to_jsonb(new) ->> 'verified_by', '')::uuid
  );
  insert into public.audit_logs (actor_id, action, entity_type, entity_id)
  values (
    actor,
    lower(tg_table_name) || '.' || lower(tg_op),
    tg_table_name,
    entity_key
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.record_licence_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  activation_event text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  activation_event := case new.status
    when 'active' then 'activated'
    when 'suspended' then 'suspended'
    when 'revoked' then 'revoked'
    when 'expired' then 'expired'
    else 'requested'
  end;
  insert into public.licence_activations (
    licence_id, platform, trading_account_number, event, details
  ) values (
    new.id, new.platform, new.trading_account_number, activation_event,
    jsonb_build_object('changed_by', (select auth.uid()), 'status', new.status::text)
  );
  return new;
end;
$$;

create or replace function public.prevent_licence_key_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.licence_key is distinct from old.licence_key and (select auth.uid()) is not null then
    raise exception 'Licence keys cannot be edited';
  end if;
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.ea_products
  for each row execute function public.set_updated_at();
create trigger licences_updated_at before update on public.licences
  for each row execute function public.set_updated_at();
create trigger platform_links_updated_at before update on public.platform_links
  for each row execute function public.set_updated_at();
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();
create trigger licence_status_history after update of status on public.licences
  for each row execute function public.record_licence_status_change();
create trigger licence_key_immutable before update of licence_key on public.licences
  for each row execute function public.prevent_licence_key_changes();

create trigger audit_profiles after update on public.profiles
  for each row execute function public.log_admin_change();
create trigger audit_ea_products after insert or update or delete on public.ea_products
  for each row execute function public.log_admin_change();
create trigger audit_ea_versions after insert or update or delete on public.ea_versions
  for each row execute function public.log_admin_change();
create trigger audit_ea_files after insert or update or delete on public.ea_files
  for each row execute function public.log_admin_change();
create trigger audit_licences after insert or update or delete on public.licences
  for each row execute function public.log_admin_change();
create trigger audit_customers after update on public.customers
  for each row execute function public.log_admin_change();
create trigger audit_platform_links after insert or update or delete on public.platform_links
  for each row execute function public.log_admin_change();
create trigger audit_support_tickets after insert or update or delete on public.support_tickets
  for each row execute function public.log_admin_change();
create trigger audit_roles after insert or update or delete on public.user_roles
  for each row execute function public.log_admin_change();
create trigger audit_mentor_accounts after insert or update or delete on public.mentor_accounts
  for each row execute function public.log_admin_change();
create trigger audit_signals after insert or update or delete on public.signals
  for each row execute function public.log_admin_change();

insert into public.ea_products (name, slug, description) values
  ('EA Margot', 'ea-margot', 'An algorithmic trading system from the FLOYD''S EA product family.'),
  ('FLOYD MENTOR EA', 'floyd-mentor-ea', 'A disciplined trading companion, built for the FLOYD''S EA ecosystem.'),
  ('EA BUMBLEBEE SNIPER', 'ea-bumblebee-sniper', 'Precision-focused automation designed for selective market opportunities.'),
  ('FLOYD''S LIQUIDITY SCALPER AI', 'floyds-liquidity-scalper-ai', 'A liquidity-aware scalping system for supported trading platforms.'),
  ('GOLDEN SNIPER', 'golden-sniper', 'A focused gold-market automation product in the FLOYD''S EA range.')
on conflict (slug) do nothing;

update public.ea_products
set strategy_briefing = $briefing$# FLOYD'S GOLDEN SNIPER AI

## EA-MERGE STRATEGY AND DEVELOPMENT BRIEFING

**Strategy Owner:** FLOYD  
**Platform:** MetaTrader 5 (MT5)  
**Integration:** EA-Merge  
**EA Type:** Independent Automated Expert Advisor  
**Strategy:** Hybrid AI Liquidity Scalping

### 1. Main objective

Specify an independent, fully automated multi-symbol scalping Expert Advisor that identifies trading opportunities using liquidity analysis, smart money concepts, market structure and multi-timeframe confirmation. It must operate independently without modifying or interfering with other trading robots.

### 2. Instrument selection

Scan broker-supported instruments, supporting broker symbol prefixes and suffixes. Priority order:

1. XAUUSD / GOLD (highest priority)
2. US30
3. Major and minor Forex pairs
4. Other precious metals
5. Stock indices
6. Energies
7. Cryptocurrencies
8. Synthetic instruments where supported

### 3. Strategy components

Combine Smart Money Concepts (SMC), liquidity sweeps and stop hunts, Break of Structure (BOS), Change of Character (CHoCH), Order Blocks (OB), Fair Value Gaps (FVG), support and resistance, Fibonacci retracement, trend and momentum confirmation, and volatility analysis.

### 4. Multi-timeframe analysis

- H1: primary market direction
- M15: trend and setup confirmation
- M5: entry identification and execution

Require multi-timeframe confirmation before opening a trade.

### 5. Signal requirements

Minimum signal strength: 80%. Identify BUY and SELL opportunities automatically while avoiding weak signals, conflicting market conditions and poor entry locations.

### 6. Automatic execution requirements

Specify automatic BUY and SELL execution, fast order placement, broker execution confirmation, order-ticket and execution-result verification, handling for requotes/rejected orders/invalid volume, broker-valid lot sizing, and simultaneous trading across supported instruments.

### 7. Trade management

Specify automatic Stop Loss and Take Profit; TP1, TP2 and TP3 where supported; break-even protection; optional trailing stop; independent per-instrument management; and duplicate-signal prevention.

### 8. Risk management

No martingale, uncontrolled grid, or uncontrolled lot multiplication. Include spread protection, configurable maximum open trades, overall exposure protection, daily drawdown protection, and broker minimum/maximum lot validation.

### 9. EA-Merge integration requirements

Connect to EA-Merge; receive and validate trading configuration; support MT5 account authentication; display connection status; report BUY/SELL signals, actual executed trades, synchronized open positions and closed trades, and execution errors; maintain independent magic numbers and trade identification. A successful server connection must never be treated as proof that a trade was executed.

### 10. Final development requirements

Deliver an independently compiled MT5 Expert Advisor (.mq5 and .ex5), tested on an MT5 demo account before live deployment. Prioritize GOLD and US30 while scanning other supported instruments, and preserve the EA's independent identity and strategy.

> Specification only. This website does not implement or verify MT5 trade execution, EA-Merge connectivity, compiled EA files, licensing inside the EA, or demo-account testing.$briefing$
where slug = 'golden-sniper';

insert into public.platform_links (name, url, description, display_order) values
  ('FLOYD''S EA-MERGE', 'https://floyds-merge-mate.lovable.app', 'A streamlined destination for the EA-MERGE platform.', 1),
  ('FLOYD''S TRADE BRIDGE', 'https://floydstradebridge.lovable.app', 'Connect your trading workflow with the Trade Bridge platform.', 2),
  ('GOLDEN SNIPER / SIGNAL FORGE', 'https://floydsignal-forge.lovable.app', 'Explore Golden Sniper and Signal Forge tools.', 3)
on conflict (name) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ea-files', 'ea-files', false, 52428800, null)
on conflict (id) do update set public = false;

create policy "Admins manage private EA files" on storage.objects for all
  using (bucket_id = 'ea-files' and public.is_master_admin())
  with check (bucket_id = 'ea-files' and public.is_master_admin());
