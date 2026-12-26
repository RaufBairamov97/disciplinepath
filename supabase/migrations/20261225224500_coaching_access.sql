-- Coaching (check-ins, notes, messages) comes with the $45 and $125 plans.
-- The rules live here so they hold no matter what the browser sends.

-- 1. What each person pays. Written by the server only.
CREATE TABLE public.member_plans (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  monthly_amount integer NOT NULL CHECK (monthly_amount BETWEEN 0 AND 10000),
  -- stripe: confirmed with Stripe. coach: set by hand. existing: had an account
  -- before plans were introduced.
  source text NOT NULL CHECK (source IN ('stripe', 'coach', 'existing')),
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.member_plans FROM anon, authenticated;
GRANT SELECT ON public.member_plans TO authenticated;
GRANT ALL ON public.member_plans TO service_role;
ALTER TABLE public.member_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View own plan" ON public.member_plans FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER member_plans_updated BEFORE UPDATE ON public.member_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Nobody loses coaching they already have when this ships.
INSERT INTO public.member_plans (user_id, monthly_amount, source)
SELECT user_id, 45, 'existing' FROM public.user_roles WHERE role = 'client'
ON CONFLICT (user_id) DO NOTHING;

-- Takes no argument, so it cannot be used to look up someone else's plan.
CREATE FUNCTION public.has_coaching() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.member_plans
    WHERE user_id = auth.uid()
      AND monthly_amount >= 45
      AND (valid_until IS NULL OR valid_until > now())
  )
$$;
REVOKE ALL ON FUNCTION public.has_coaching() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_coaching() TO authenticated, service_role;

-- 2. Weekly check-ins the coach can read, answer and mark as reviewed.
CREATE TABLE public.check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  weight numeric NOT NULL CHECK (weight BETWEEN 30 AND 400),
  energy smallint NOT NULL CHECK (energy BETWEEN 1 AND 10),
  hunger smallint NOT NULL CHECK (hunger BETWEEN 1 AND 10),
  recovery smallint NOT NULL CHECK (recovery BETWEEN 1 AND 10),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  photo_paths text[] NOT NULL DEFAULT '{}' CHECK (cardinality(photo_paths) <= 3),
  coach_reply text NOT NULL DEFAULT '' CHECK (char_length(coach_reply) <= 4000),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX check_ins_user_idx ON public.check_ins (user_id, day DESC);
REVOKE ALL ON public.check_ins FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.check_ins TO authenticated;
GRANT UPDATE (coach_reply, reviewed_at, reviewed_by) ON public.check_ins TO authenticated;
GRANT ALL ON public.check_ins TO service_role;
ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View check-ins" ON public.check_ins FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Coached clients send check-ins" ON public.check_ins FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND public.has_coaching()
    AND reviewed_at IS NULL AND reviewed_by IS NULL AND coach_reply = ''
  );
CREATE POLICY "Clients erase own check-ins" ON public.check_ins FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Coaches review check-ins" ON public.check_ins FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (
    reviewed_by = auth.uid()
    AND (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))
  );

-- 3. Progress photos, in a private bucket. Files sit under the owner's id.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('checkin-photos', 'checkin-photos', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO NOTHING;
CREATE POLICY "View check-in photos" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'checkin-photos'
    AND ((storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))
  );
CREATE POLICY "Coached clients add check-in photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'checkin-photos' AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.has_coaching()
  );
CREATE POLICY "Clients erase own check-in photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'checkin-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 4. Health answers. Coaches see them only for clients who have coaching and
-- who agreed to the consent wording that says the coach can read them.
-- '2026.08-v1' is the older wording, which did not say so.
CREATE POLICY "Coaches view coached clients' assessments" ON public.assessments FOR SELECT TO authenticated
  USING (
    consent_version <> '2026.08-v1'
    AND (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))
    AND EXISTS (
      SELECT 1 FROM public.member_plans m
      WHERE m.user_id = assessments.user_id AND m.monthly_amount >= 45
        AND (m.valid_until IS NULL OR m.valid_until > now())
    )
  );

-- 5. Notes and messages from clients need coaching too.
DROP POLICY "Users manage their own log notes" ON public.client_log_notes;
CREATE POLICY "Coached clients send log notes" ON public.client_log_notes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.has_coaching());
GRANT DELETE ON public.client_log_notes TO authenticated;
CREATE POLICY "Clients erase own log notes" ON public.client_log_notes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY "Participants create their conversations" ON public.conversations;
CREATE POLICY "Participants create their conversations" ON public.conversations FOR INSERT TO authenticated
  WITH CHECK (
    (auth.uid() = client_id AND public.has_coaching())
    OR (auth.uid() = coach_id AND (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin')))
  );

DROP POLICY "Participants send messages" ON public.messages;
CREATE POLICY "Participants send messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND ((c.client_id = auth.uid() AND public.has_coaching())
          OR (c.coach_id = auth.uid() AND (public.has_role(auth.uid(), 'coach') OR public.has_role(auth.uid(), 'admin'))))
    )
  );
