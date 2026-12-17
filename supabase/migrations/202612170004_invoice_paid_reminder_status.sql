-- Track whether an invoice has been manually marked paid for reminder purposes.
-- This flag does not create a payment or change invoice/payment totals.
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS is_paid boolean NOT NULL DEFAULT false;
