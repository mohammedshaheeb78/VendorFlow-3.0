create extension if not exists pgcrypto;
create table public.vendors(id uuid primary key default gen_random_uuid(),name text not null,code text,phone text,gstin text,opening_balance numeric(14,2) not null default 0,created_at timestamptz not null default now());
create table public.invoices(id uuid primary key default gen_random_uuid(),vendor_id uuid not null references public.vendors(id),invoice_no text not null,invoice_date date,due_date date,amount numeric(14,2) not null check(amount>=0),created_at timestamptz not null default now());
create table public.payments(id uuid primary key default gen_random_uuid(),vendor_id uuid not null references public.vendors(id),payment_date date,amount numeric(14,2) not null check(amount>0),mode text,reference text,created_at timestamptz not null default now());
alter table public.vendors enable row level security;alter table public.invoices enable row level security;alter table public.payments enable row level security;
create policy vf_vendors on public.vendors for all to authenticated using((auth.jwt()->'app_metadata'->>'vendorflow_access')='true') with check((auth.jwt()->'app_metadata'->>'vendorflow_access')='true');
create policy vf_invoices on public.invoices for all to authenticated using((auth.jwt()->'app_metadata'->>'vendorflow_access')='true') with check((auth.jwt()->'app_metadata'->>'vendorflow_access')='true');
create policy vf_payments on public.payments for all to authenticated using((auth.jwt()->'app_metadata'->>'vendorflow_access')='true') with check((auth.jwt()->'app_metadata'->>'vendorflow_access')='true');
alter publication supabase_realtime add table public.vendors,public.invoices,public.payments;
