-- Restricted, read-only payroll summaries for individually authorized Viewer accounts.
-- Does not add SELECT access to any staff/payroll base table.
begin;

create or replace function public.vendorflow_viewer_payroll_summary()
returns table (
  payroll_id uuid,
  staff_name text,
  salary_type text,
  salary_amount numeric,
  period_start date,
  period_end date,
  gross_amount numeric,
  salary_installments numeric,
  cash_advances_received numeric,
  deductions numeric,
  net_pay numeric,
  payroll_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or coalesce(auth.jwt()->'app_metadata'->>'vendorflow_viewer','') <> 'true'
     or coalesce(auth.jwt()->'app_metadata'->>'viewer_approved','') <> 'true'
     or coalesce(auth.jwt()->'app_metadata'->>'vendorflow_payroll','') <> 'true' then
    raise exception 'Payroll viewer access is not authorized' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    s.full_name,
    p.salary_type_snapshot,
    p.salary_amount_snapshot,
    p.period_start,
    p.period_end,
    p.gross_amount,
    coalesce(sp.total,0) + coalesce(sal.total,0),
    coalesce(ca.total,0),
    p.other_deductions + coalesce(ar.total,0),
    greatest(0, p.net_amount - coalesce(ar.total,0)),
    p.status
  from public.payroll p
  join public.staff s on s.id = p.staff_id
  left join lateral (
    select sum(x.amount) as total
    from public.salary_payments x
    where x.payroll_id = p.id
  ) sp on true
  left join lateral (
    select sum(x.amount) as total
    from public.staff_salary_payouts x
    where x.staff_id = p.staff_id
      and x.salary_month = p.period_start
  ) sal on true
  left join lateral (
    select sum(x.amount) as total
    from public.staff_cash_advances x
    where x.staff_id = p.staff_id
      and x.advance_date between p.period_start and p.period_end
  ) ca on true
  left join lateral (
    select sum(x.amount) as total
    from public.staff_cash_advance_repayments x
    where x.payroll_id = p.id
  ) ar on true
  where p.status = 'approved'
  order by p.period_start desc, s.full_name asc;
end;
$$;

revoke all on function public.vendorflow_viewer_payroll_summary() from public, anon;
grant execute on function public.vendorflow_viewer_payroll_summary() to authenticated;

commit;
