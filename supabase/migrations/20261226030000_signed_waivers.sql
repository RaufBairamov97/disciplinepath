-- Proof that a client signed: who, when, which text and the signature itself.
-- Nobody can change or delete a signed form from the app.
CREATE TABLE public.signed_waivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Kept without the account if the account is deleted.
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text NOT NULL DEFAULT '',
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 80),
  signature text NOT NULL CHECK (
    signature LIKE 'data:image/png;base64,%' AND char_length(signature) BETWEEN 100 AND 1500000
  ),
  -- The text they saw. Each version is in the project's history.
  version text NOT NULL CHECK (char_length(version) BETWEEN 1 AND 40),
  signed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, version)
);
REVOKE ALL ON public.signed_waivers FROM anon, authenticated;
GRANT SELECT ON public.signed_waivers TO authenticated;
-- The time and the email come from the server, never from the browser.
GRANT INSERT (user_id, full_name, signature, version) ON public.signed_waivers TO authenticated;
GRANT ALL ON public.signed_waivers TO service_role;
ALTER TABLE public.signed_waivers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View signed forms" ON public.signed_waivers FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_my_client(user_id));
CREATE POLICY "Clients sign for themselves" ON public.signed_waivers FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE FUNCTION public.stamp_signed_waiver() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  NEW.signed_at := now();
  NEW.email := coalesce((SELECT email FROM auth.users WHERE id = NEW.user_id), '');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.stamp_signed_waiver() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER signed_waivers_stamp BEFORE INSERT ON public.signed_waivers
  FOR EACH ROW EXECUTE FUNCTION public.stamp_signed_waiver();

-- Nobody trains in person before they sign.
DROP POLICY "Clients request bookings" ON public.session_bookings;
CREATE POLICY "Clients request bookings" ON public.session_bookings FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = client_id AND public.has_booking()
    AND status = 'requested' AND coach_id IS NULL AND coach_reply = '' AND starts_at > now()
    AND EXISTS (SELECT 1 FROM public.signed_waivers w WHERE w.user_id = auth.uid())
  );
