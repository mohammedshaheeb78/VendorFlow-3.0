# VendorFlow 3.0 starter
This is the first synchronized foundation, not a complete accounting release.

## Setup
1. Create a Supabase project.
2. Run `supabase/schema.sql` in its SQL Editor.
3. Enable Anonymous Sign-Ins in Supabase Authentication.
4. Deploy `supabase/functions/unlock` as an Edge Function named `unlock`.
5. Set the Edge Function secret `VENDORFLOW_SHARED_CODE` to a strong shared code. Supabase supplies the standard URL, anon key and service-role key to deployed functions.
6. Upload the contents of this folder to the root of a GitHub Pages repository.
7. On each phone, open the Pages URL and enter the project URL, public anon key and same shared code.

The service-role key and shared code must never be placed in the website JavaScript. The Edge Function checks the code and grants an authorization claim; database RLS policies protect the tables.

## Current scope and limitations
Vendor, invoice and payment add/edit/delete; shared cloud tables; realtime refresh; mobile responsive layout. The shared code authorizes anyone who knows it, so share only with trusted people and rotate if exposed.

Not yet implemented: invoice payment allocations, detailed running ledger rows, offline edit queue, import/migration from old VendorFlow, audit log and accounting controls. Existing local records are NOT automatically migrated. Export a JSON backup from the old app and keep it safe. This starter is not audited accounting software; test with sample data first.
