# FLOYD'S EA

Mobile-first public site and customer/admin portal for the FLOYD'S EA trading ecosystem. The three linked Lovable products remain independent; this site only provides the central homepage and account/licensing portal.

## Stack

- React + TypeScript + Vite
- Supabase Auth, PostgreSQL, private Storage, RLS, and Edge Functions
- Manual South African payment flow: the customer requests the QR code in WhatsApp; the owner verifies payment in the admin portal before access is enabled
- Database-backed customer profile and payment wallet, admin-published signals, live account/key statistics

## Local setup

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The payment WhatsApp number defaults to the supplied South African number; set `VITE_PAYMENT_WHATSAPP` to change it. Optional settings: `VITE_SUPPORT_WHATSAPP`, `VITE_SUPPORT_EMAIL`, and `VITE_PROMO_VIDEO_URL`.
2. Install dependencies with `npm install`.
3. Apply the database migration with `supabase db push` (or run `supabase/migrations/202612170001_initial_schema.sql` in the Supabase SQL editor).
4. Configure Edge Function secrets and deploy functions:

   ```sh
   supabase functions deploy request-payment-qr
   supabase functions deploy admin-create-licence
   supabase functions deploy admin-verify-payment
   supabase functions deploy request-activation
   supabase functions deploy validate-licence
   supabase functions deploy download-ea-file
   ```

   Edge Functions use Supabase's `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` runtime secrets. The service-role key must never be added to a frontend environment variable.
5. Create or confirm the owner account in Supabase Auth, then grant the master administrator role from the SQL editor. Replace the email before executing:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'master_admin'
   from auth.users
   where lower(email) = lower('floydmntengwane@gmail.com')
   on conflict (user_id, role) do nothing;

   insert into public.mentor_accounts (owner_name, mentor_id, user_id)
   select 'FLOYD''S EA', '7287', id
   from auth.users
   where lower(email) = lower('floydmntengwane@gmail.com')
   on conflict (mentor_id) do update set user_id = excluded.user_id;
   ```
6. Run `npm run dev`. Build with `npm run build`.

The role is not self-assignable: `user_roles` has no customer insert policy. Admin endpoints independently verify the signed-in user's `master_admin` role, and database/storage operations are restricted with RLS. Supabase Auth email confirmation and password recovery settings should be configured before production.

## WhatsApp QR payment process

The R250 once-off CTA creates a pending payment reference on the server and opens WhatsApp to the configured FLOYD'S EA number with the customer and payment references prefilled. The owner sends the QR code, confirms receipt outside the website, and marks the matching pending payment as verified in the admin portal. Only the server-side verification function changes the payment to paid and enables platform access. A WhatsApp launch or customer message never confirms payment.

The supplied phone number is `0780679614`; links normalize it to South Africa's `27` country code. Configure the merchant's QR-payment process and manually reconcile each payment before using this flow for real funds.

## Security and operations

- Private `ea-files` storage: master admins can upload/manage files; customers only receive short-lived signed URLs for compiled files associated with their own active, unexpired licence and paid access. Source files are not customer-downloadable.
- Licence keys are generated with Web Crypto in `admin-create-licence`; customers cannot create or modify licences. New licences start pending until the master admin activates them.
- `GOLDEN SNIPER` licences include the supplied FLOYD'S GOLDEN SNIPER AI strategy briefing. The master admin can edit the briefing on the EA Products screen; customers see the current briefing with their own assigned licence.
- Customer activation requests are recorded in history and do not activate a licence. `validate-licence` requires an authenticated customer and checks customer ownership, product platform, account binding, status, expiry, and paid access.
- The customer-facing validator is not an EA integration. Do not claim MT4/MT5 terminal-side validation or trading activation is working until the EA has been integrated with and tested against this endpoint.
- Manual payment verification is serialized and atomic in PostgreSQL and audited. Admin product, licence, role, customer access, support-ticket, and platform-link changes are logged.
- Test RLS using at least two customer accounts and one master-admin account. Verify customer cross-account reads/downloads fail, admin operations succeed, pending payment does not unlock access, and only compiled files for an assigned active licence can be downloaded.
- Three platform links are seeded and remain separate external products; no databases, accounts, or trading operations are shared.

## Production setup still required

Configure the production Supabase project, frontend environment variables, owner account/role, mail settings, support email, and a real promotional video URL. Upload reviewed EA versions and assign tested licences before inviting customers. The supplied promotional artwork was a visual reference; the public site uses original CSS trading artwork and does not claim integration with the three external platforms.
