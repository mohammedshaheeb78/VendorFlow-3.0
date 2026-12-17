-- Read-only aggregate Staff overview for individually authorized Viewer accounts.
-- No staff names, phone numbers, attendance rows, leave reasons, or payroll amounts are returned.
begin;

create or replace function public.vendorflow_viewer_staff_overview()
returns table (
  summary_date date,
  active_staff integer,
  present_today integer,
  absent_today integer,
  on_approved_leave integer,
  pending_leave_approvals integer,
  attendance_entries integer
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
    raise exception 'Staff overview access is not authorized' using errcode = '42501';
  end if;

  return query
  select
    current_date,
    (select count(*)::integer from public.staff s where s.is_active),
    (select count(*)::integer
       from public.attendance a
       join public.staff s on s.id = a.staff_id and s.is_active
      where a.attendance_date = current_date and a.status = 'present'),
    (select count(*)::integer
       from public.attendance a
       join public.staff s on s.id = a.staff_id and s.is_active
      where a.attendance_date = current_date and a.status = 'absent'),
    (select count(distinct l.staff_id)::integer
       from public.staff_leaves l
       join public.staff s on s.id = l.staff_id and s.is_active
      where l.status = 'approved'
        and l.start_date <= current_date
        and l.end_date >= current_date),
    (select count(*)::integer
       from public.staff_leaves l
       join public.staff s on s.id = l.staff_id and s.is_active
      where l.status = 'pending'),
    (select count(*)::integer
       from public.attendance a
       join public.staff s on s.id = a.staff_id and s.is_active
      where a.attendance_date = current_date);
end;
$$;

revoke all on function public.vendorflow_viewer_staff_overview() from public, anon;
grant execute on function public.vendorflow_viewer_staff_overview() to authenticated;

commit;
