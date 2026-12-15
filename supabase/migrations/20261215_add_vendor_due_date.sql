-- VendorFlow: optional due date for each vendor.
-- Safe to run more than once; existing vendor records remain unchanged.
alter table public.vendors
add column if not exists due_date date null;
