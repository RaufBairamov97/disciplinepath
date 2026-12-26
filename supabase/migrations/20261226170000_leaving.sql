-- Leaving: a coach can pass a client on, and a client can finish the month
-- they paid for before their account is deleted.

-- Set when the coach leaves this client for another coach. Until somebody picks
-- them up they stay with the coach they have, so nobody is ever without one.
ALTER TABLE public.client_coaches ADD COLUMN open_since timestamptz;

-- A coach with clients can't be deleted, or those clients would have no coach.
ALTER TABLE public.client_coaches DROP CONSTRAINT client_coaches_coach_id_fkey;
ALTER TABLE public.client_coaches ADD CONSTRAINT client_coaches_coach_id_fkey
  FOREIGN KEY (coach_id) REFERENCES auth.users(id);
-- These two stopped any coach from being deleted, also one without clients.
ALTER TABLE public.client_plans DROP CONSTRAINT client_plans_updated_by_fkey;
ALTER TABLE public.client_plans ADD CONSTRAINT client_plans_updated_by_fkey
  FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.client_schedule DROP CONSTRAINT client_schedule_coach_id_fkey;
ALTER TABLE public.client_schedule ADD CONSTRAINT client_schedule_coach_id_fkey
  FOREIGN KEY (coach_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Moves a client who was left to the signed-in coach. Returns the coach they had.
CREATE FUNCTION public.pick_up_client(_client_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  old_coach uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'coach') THEN
    RAISE EXCEPTION 'only a coach can do this' USING ERRCODE = '42501';
  END IF;
  -- The lock makes the second of two coaches wait, and then find nothing.
  SELECT coach_id INTO old_coach FROM public.client_coaches
  WHERE client_id = _client_id AND open_since IS NOT NULL AND coach_id <> auth.uid()
    AND client_id <> auth.uid()
  FOR UPDATE;
  IF old_coach IS NULL THEN
    RETURN NULL;
  END IF;
  UPDATE public.client_coaches SET coach_id = auth.uid(), open_since = NULL
  WHERE client_id = _client_id;
  UPDATE public.client_schedule SET coach_id = auth.uid() WHERE client_id = _client_id;
  -- The new coach may not be free then, so they answer these again.
  UPDATE public.session_bookings SET status = 'requested', coach_id = NULL, coach_reply = ''
  WHERE client_id = _client_id AND status = 'confirmed' AND starts_at > now();
  RETURN old_coach;
END;
$$;
REVOKE ALL ON FUNCTION public.pick_up_client(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pick_up_client(uuid) TO authenticated;

-- Accounts that are deleted once the paid month is over. Only the server writes it.
CREATE TABLE public.account_deletions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  delete_after timestamptz NOT NULL,
  -- We cancelled the plan for this, so keeping the account brings it back.
  ended_plan boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.account_deletions FROM anon, authenticated;
GRANT SELECT ON public.account_deletions TO authenticated;
GRANT ALL ON public.account_deletions TO service_role;
ALTER TABLE public.account_deletions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View own deletion" ON public.account_deletions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
