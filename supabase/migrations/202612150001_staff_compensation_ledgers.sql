-- Additive compensation ledgers. Existing vendor, invoice, payment, staff and payroll tables/policies are unchanged.
create table if not exists public.staff_cash_advances (
 id uuid primary key default gen_random_uuid(),
 staff_id uuid not null references public.staff(id) on delete restrict,
 advance_date date not null default current_date,
 amount numeric(12,2) not null check (amount > 0),
 note text,
 created_at timestamptz not null default now()
);
create table if not exists public.staff_cash_advance_repayments (
 id uuid primary key default gen_random_uuid(),
 advance_id uuid not null references public.staff_cash_advances(id) on delete restrict,
 staff_id uuid not null references public.staff(id) on delete restrict,
 payroll_id uuid references public.payroll(id) on delete restrict,
 recovery_date date not null default current_date,
 amount numeric(12,2) not null check (amount > 0),
 note text,
 created_at timestamptz not null default now()
);
create table if not exists public.staff_salary_payouts (
 id uuid primary key default gen_random_uuid(),
 staff_id uuid not null references public.staff(id) on delete restrict,
 payroll_id uuid references public.payroll(id) on delete set null,
 payment_date date not null default current_date,
 salary_month date not null,
 amount numeric(12,2) not null check (amount > 0),
 payment_method text not null default 'cash',
 reference text,
 note text,
 created_at timestamptz not null default now(),
 constraint staff_salary_payouts_month_first check (extract(day from salary_month)=1)
);
alter table public.staff_cash_advances enable row level security;
alter table public.staff_cash_advance_repayments enable row level security;
alter table public.staff_salary_payouts enable row level security;
drop policy if exists "staff_cash_advances_owner_access" on public.staff_cash_advances;
create policy "staff_cash_advances_owner_access" on public.staff_cash_advances for all to authenticated using ((auth.jwt()->'app_metadata'->>'vendorflow_access')='true') with check ((auth.jwt()->'app_metadata'->>'vendorflow_access')='true');
drop policy if exists "staff_cash_advance_repayments_owner_access" on public.staff_cash_advance_repayments;
create policy "staff_cash_advance_repayments_owner_access" on public.staff_cash_advance_repayments for all to authenticated using ((auth.jwt()->'app_metadata'->>'vendorflow_access')='true') with check ((auth.jwt()->'app_metadata'->>'vendorflow_access')='true');
drop policy if exists "staff_salary_payouts_owner_access" on public.staff_salary_payouts;
create policy "staff_salary_payouts_owner_access" on public.staff_salary_payouts for all to authenticated using ((auth.jwt()->'app_metadata'->>'vendorflow_access')='true') with check ((auth.jwt()->'app_metadata'->>'vendorflow_access')='true');
grant select,insert,update,delete on public.staff_cash_advances to authenticated;
grant select,insert,update,delete on public.staff_cash_advance_repayments to authenticated;
grant select,insert,update,delete on public.staff_salary_payouts to authenticated;
