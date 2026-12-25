# Test setup

Run the app against a separate database and Stripe test mode, so nothing
touches the live app. Share the values privately, never in an issue or pull
request.

## 1. Test database

1. Create a new Supabase project for testing.
2. Apply the migrations to it. `supabase/config.toml` names the original
   project, so always pass the test project's own ref, and check it before
   running `db push`:

   ```sh
   npx supabase login
   npx supabase link --project-ref <test-project-ref>
   npx supabase db push
   ```

3. New sign-ups are clients. To make a test coach, sign up in the app, then run
   this in the test project's SQL editor:

   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'coach' FROM auth.users WHERE email = '<test coach email>'
   ON CONFLICT (user_id, role) DO NOTHING;
   ```

## 2. Stripe test mode

1. In Stripe test mode, create one product with four monthly prices: 15, 30, 45
   and 75, in the same currency as the live ones.
2. Save the customer portal settings once in test mode, or "manage plan" fails.
3. Copy the `sk_test_` secret key and the four `price_` IDs.

## 3. Local settings

1. Copy `.env.example` to `.env` and fill in the Supabase and Stripe values.
   Keep `APP_ENV=local`: it makes the app refuse a live Stripe key.
2. Run `npm run dev`, sign up, and pay with Stripe's test card
   `4242 4242 4242 4242`, any future date and any CVC.
