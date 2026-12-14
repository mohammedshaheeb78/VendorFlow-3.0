-- VendorFlow Staff Management: additive schema only.
-- Apply this migration in the Supabase SQL Editor after reviewing it.
-- Existing vendors, invoices, payments, authentication, and their policies are untouched.

begin;

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  staff_code text not null unique,
  full_name text not null,
  phone text,
  joining_date date not null default current_date,
  salary_type text not null check (salary_type in ('monthly', 'daily')),
  salary_amount numeric(12,2) not null check (salary_amount >= 0),
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id) on delete restrict,
  attendance_date date not null,
  status text not null check (status in (
    'present', 'absent', 'half_day', 'paid_leave',
    'unpaid_leave', 'weekly_off', 'holiday'
  )),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, attendance_date)
);

-- Leave periods are inclusive calendar-day ranges. Paid/unpaid allocation
-- is calculated against the accrued balance when payroll is prepared.
create table if not exists public.staff_leaves (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id) on delete restrict,
  start_date date not null,
  end_date date not null,
  total_calendar_days integer generated always as ((end_date - start_date) + 1) stored,
  reason text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- Payroll rows store an immutable calculation snapshot once approved.
create table if not exists public.payroll (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id) on delete restrict,
  period_start date not null,
  period_end date not null,
  salary_type_snapshot text not null check (salary_type_snapshot in ('monthly', 'daily')),
  salary_amount_snapshot numeric(12,2) not null check (salary_amount_snapshot >= 0),
  paid_leave_days numeric(8,3) not null default 0 check (paid_leave_days >= 0),
  unpaid_leave_days numeric(8,3) not null default 0 check (unpaid_leave_days >= 0),
  payable_days numeric(8,3) not null default 0 check (payable_days >= 0),
  gross_amount numeric(12,2) not null default 0 check (gross_amount >= 0),
  other_deductions numeric(12,2) not null default 0 check (other_deductions >= 0),
  net_amount numeric(12,2) not null default 0 check (net_amount >= 0),
  calculation_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'approved', 'void')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start),
  unique (staff_id, period_start, period_end)
);

create table if not exists public.salary_payments (
  id uuid primary key default gen_random_uuid(),
  payroll_id uuid not null references public.payroll(id) on delete restrict,
  staff_id uuid not null references public.staff(id) on delete restrict,
  payment_date date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text,
  reference text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists attendance_staff_date_idx
  on public.attendance (staff_id, attendance_date);
create index if not exists staff_leaves_staff_dates_idx
  on public.staff_leaves (staff_id, start_date, end_date);
create index if not exists payroll_staff_period_idx
  on public.payroll (staff_id, period_start, period_end);
create index if not exists salary_payments_payroll_idx
  on public.salary_payments (payroll_id, payment_date);

-- Keep updated_at current for editable records.
create or replace function public.vendorflow_staff_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists staff_set_updated_at on public.staff;
create trigger staff_set_updated_at before update on public.staff
for each row execute function public.vendorflow_staff_set_updated_at();

drop trigger if exists attendance_set_updated_at on public.attendance;
create trigger attendance_set_updated_at before update on public.attendance
for each row execute function public.vendorflow_staff_set_updated_at();

drop trigger if exists staff_leaves_set_updated_at on public.staff_leaves;
create trigger staff_leaves_set_updated_at before update on public.staff_leaves
for each row execute function public.vendorflow_staff_set_updated_at();

drop trigger if exists payroll_set_updated_at on public.payroll;
create trigger payroll_set_updated_at before update on public.payroll
for each row execute function public.vendorflow_staff_set_updated_at();

-- RLS: only signed-in users carrying the existing VendorFlow access claim.
alter table public.staff enable row level security;
alter table public.attendance enable row level security;
alter table public.staff_leaves enable row level security;
alter table public.payroll enable row level security;
alter table public.salary_payments enable row level security;

drop policy if exists "VendorFlow access staff" on public.staff;
create policy "VendorFlow access staff" on public.staff
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true')
with check ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true');

drop policy if exists "VendorFlow access attendance" on public.attendance;
create policy "VendorFlow access attendance" on public.attendance
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true')
with check ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true');

drop policy if exists "VendorFlow access staff leaves" on public.staff_leaves;
create policy "VendorFlow access staff leaves" on public.staff_leaves
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true')
with check ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true');

drop policy if exists "VendorFlow access payroll" on public.payroll;
create policy "VendorFlow access payroll" on public.payroll
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true')
with check ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true');

drop policy if exists "VendorFlow access salary payments" on public.salary_payments;
create policy "VendorFlow access salary payments" on public.salary_payments
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true')
with check ((auth.jwt() -> 'app_metadata' ->> 'vendorflow_access') = 'true');

grant select, insert, update, delete on public.staff to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.staff_leaves to authenticated;
grant select, insert, update, delete on public.payroll to authenticated;
grant select, insert, update, delete on public.salary_payments to authenticated;

commit;
