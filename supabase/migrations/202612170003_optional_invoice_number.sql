-- Allow invoices to be saved without an invoice number.
-- Existing invoice numbers are preserved.
alter table public.invoices
  alter column invoice_no drop not null;
