-- In-person sessions. Clients on the $125 plan ask for a time and place; the
-- coach confirms or declines. Two clients can share a session.

CREATE FUNCTION public.has_booking() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.member_plans
    WHERE user_id = auth.uid()
      AND monthly_amount >= 125
      AND (valid_until IS NULL OR valid_until > now())
  )
$$;
REVOKE ALL ON FUNCTION public.has_booking() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_booking() TO authenticated, service_role;

CREATE TABLE public.session_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  coach_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  location text NOT NULL CHECK (char_length(btrim(location)) BETWEEN 3 AND 300),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'confirmed', 'declined', 'cancelled')),
  coach_reply text NOT NULL DEFAULT '' CHECK (char_length(coach_reply) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND ends_at <= starts_at + interval '3 hours')
);
CREATE INDEX session_bookings_client_idx ON public.session_bookings (client_id, starts_at DESC);
CREATE INDEX session_bookings_confirmed_idx ON public.session_bookings (coach_id, starts_at)
  WHERE status = 'confirmed';
-- One person cannot take both places in a session.
CREATE UNIQUE INDEX session_bookings_once_idx ON public.session_bookings (client_id, starts_at)
  WHERE status IN ('requested', 'confirmed');

REVOKE ALL ON public.session_bookings FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.session_bookings TO authenticated;
GRANT UPDATE (status, coach_id, coach_reply) ON public.session_bookings TO authenticated;
GRANT ALL ON public.session_bookings TO service_role;
ALTER TABLE public.session_bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View bookings" ON public.session_bookings FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Clients request bookings" ON public.session_bookings FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = client_id AND public.has_booking()
    AND status = 'requested' AND coach_id IS NULL AND coach_reply = '' AND starts_at > now()
  );
CREATE POLICY "Clients cancel own bookings" ON public.session_bookings FOR UPDATE TO authenticated
  USING (auth.uid() = client_id AND status IN ('requested', 'confirmed'))
  WITH CHECK (auth.uid() = client_id AND status = 'cancelled');
CREATE POLICY "Coaches answer bookings" ON public.session_bookings FOR UPDATE TO authenticated
  USING (
    status IN ('requested', 'confirmed')
    AND (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))
  )
  WITH CHECK (
    coach_id = auth.uid() AND status IN ('confirmed', 'declined', 'cancelled')
    AND (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))
  );
CREATE POLICY "Clients erase own bookings" ON public.session_bookings FOR DELETE TO authenticated
  USING (auth.uid() = client_id);

-- Twenty sessions a month, counted by the (UTC) month the session is in. Declined
-- and cancelled ones do not count.
CREATE FUNCTION public.enforce_booking_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- One request at a time per client, so two sent together cannot both pass.
  PERFORM pg_advisory_xact_lock(hashtextextended('session_bookings:' || NEW.client_id::text, 0));
  IF (
    SELECT count(*) FROM public.session_bookings
    WHERE client_id = NEW.client_id AND status IN ('requested', 'confirmed')
      AND date_trunc('month', starts_at, 'UTC') = date_trunc('month', NEW.starts_at, 'UTC')
  ) >= 20 THEN
    RAISE EXCEPTION 'monthly session limit reached' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_booking_limit() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER session_bookings_limit BEFORE INSERT ON public.session_bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_limit();

-- A coach has one session at a time, shared by at most two clients.
CREATE FUNCTION public.enforce_session_places() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.status <> 'confirmed' THEN
    RETURN NEW;
  END IF;
  -- One answer at a time per coach, so two sent together cannot both pass.
  PERFORM pg_advisory_xact_lock(hashtextextended('session_places:' || NEW.coach_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.session_bookings
    WHERE coach_id = NEW.coach_id AND status = 'confirmed' AND id <> NEW.id
      AND tstzrange(starts_at, ends_at) && tstzrange(NEW.starts_at, NEW.ends_at)
      AND (starts_at, ends_at) <> (NEW.starts_at, NEW.ends_at)
  ) THEN
    RAISE EXCEPTION 'coach has another session then' USING ERRCODE = '23P01';
  END IF;
  IF (
    SELECT count(*) FROM public.session_bookings
    WHERE coach_id = NEW.coach_id AND status = 'confirmed' AND id <> NEW.id
      AND starts_at = NEW.starts_at
  ) >= 2 THEN
    RAISE EXCEPTION 'session is full' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_session_places() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER session_bookings_places BEFORE INSERT OR UPDATE ON public.session_bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_session_places();

-- Lets a client see which times are full without seeing who booked them.
CREATE FUNCTION public.full_sessions() RETURNS SETOF timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT starts_at FROM public.session_bookings
  WHERE status = 'confirmed' AND starts_at > now() AND public.has_booking()
  GROUP BY starts_at HAVING count(*) >= 2
$$;
REVOKE ALL ON FUNCTION public.full_sessions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.full_sessions() TO authenticated, service_role;

CREATE TRIGGER session_bookings_updated BEFORE UPDATE ON public.session_bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
