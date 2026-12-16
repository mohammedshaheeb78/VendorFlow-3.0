-- VendorFlow Viewer: self-registration with owner approval.
-- Additive migration. Existing owner policies and tables are preserved.
begin;

create table if not exists public.viewer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.viewer_profiles enable row level security;
revoke all on public.viewer_profiles from anon, authenticated;
grant select on public.viewer_profiles to authenticated;

drop policy if exists "viewer can read own registration" on public.viewer_profiles;
create policy "viewer can read own registration" on public.viewer_profiles
for select to authenticated using (user_id = auth.uid());

create or replace function public.vendorflow_create_viewer_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.viewer_profiles(user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists vendorflow_auth_user_viewer_profile on auth.users;
create trigger vendorflow_auth_user_viewer_profile
after insert on auth.users
for each row execute function public.vendorflow_create_viewer_profile();

-- Viewer SELECT permissions are separate from the existing owner policies.
-- No INSERT, UPDATE, or DELETE policy is granted to viewer accounts.
drop policy if exists "approved viewers can read vendors" on public.vendors;
create policy "approved viewers can read vendors" on public.vendors
for select to authenticated
using (
  (auth.jwt()->'app_metadata'->>'vendorflow_viewer') = 'true'
  and (auth.jwt()->'app_metadata'->>'viewer_approved') = 'true'
);

drop policy if exists "approved viewers can read invoices" on public.invoices;
create policy "approved viewers can read invoices" on public.invoices
for select to authenticated
using (
  (auth.jwt()->'app_metadata'->>'vendorflow_viewer') = 'true'
  and (auth.jwt()->'app_metadata'->>'viewer_approved') = 'true'
);

drop policy if exists "approved viewers can read payments" on public.payments;
create policy "approved viewers can read payments" on public.payments
for select to authenticated
using (
  (auth.jwt()->'app_metadata'->>'vendorflow_viewer') = 'true'
  and (auth.jwt()->'app_metadata'->>'viewer_approved') = 'true'
);

grant select on public.vendors, public.invoices, public.payments to authenticated;

commit;
