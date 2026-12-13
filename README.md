# VendorFlow 3.1 UI update

This is a front-end upgrade for the existing VendorFlow 3.0 Supabase project. It does not change or delete your Supabase tables, records, Edge Function, or shared access secret.

## Publish
Replace the existing root files in your GitHub Pages repository with the files in this folder:
- index.html
- app.js
- style.css
- manifest.json
- service-worker.js
- icon-192.png
- icon-512.png

Keep your existing `supabase/` folder and its contents. Do not rerun the SQL schema and do not redeploy the unlock function for this visual update.

## Improvements
- Larger text, buttons, form fields and touch targets.
- Dashboard summary cards, recent monthly invoice/payment chart, and top outstanding vendor chart.
- Simpler tabs and clearer empty states.
- Remembers the Supabase project URL and public key on each phone. The Supabase anonymous-auth session is restored after refresh when still valid, so the shared access code is not normally needed on every page load.
- A manual refresh button and realtime updates.

## Important security and scope notes
- Only the public project URL and public anon/publishable key are stored in this phone's browser local storage. The shared access code is not stored.
- If browser storage is cleared, the app is opened in a different browser/device, the session expires/revokes, or the device is locked out, the shared code may be needed again.
- This is online cloud sync; offline edits are not queued.
- This UI upgrade does not add invoice payment allocations, audit logs, or full transaction-by-transaction ledger accounting. The ledger view summarizes opening balance, invoices, payments and current balance.
- Test with sample records first and keep a backup of important records.
