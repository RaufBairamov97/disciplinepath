-- Each client has one coach. A coach sees only their own clients. Admins see everyone.

CREATE TABLE public.client_coaches (
  client_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  coach_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (client_id <> coach_id)
);
CREATE INDEX client_coaches_coach_idx ON public.client_coaches (coach_id);
REVOKE ALL ON public.client_coaches FROM anon, authenticated;
GRANT SELECT ON public.client_coaches TO authenticated;
GRANT ALL ON public.client_coaches TO service_role;
ALTER TABLE public.client_coaches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View own pairing" ON public.client_coaches FOR SELECT TO authenticated
  USING (auth.uid() IN (client_id, coach_id) OR public.has_role(auth.uid(), 'admin'));

-- True for the signed-in coach's own clients.
CREATE FUNCTION public.is_my_client(_client_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
    OR (public.has_role(auth.uid(), 'coach') AND EXISTS (
      SELECT 1 FROM public.client_coaches
      WHERE client_id = _client_id AND coach_id = auth.uid()
    ))
$$;
REVOKE ALL ON FUNCTION public.is_my_client(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_my_client(uuid) TO authenticated, service_role;

-- New clients go to the first coach. A client who joined before there was a
-- coach goes to the first one added.
CREATE FUNCTION public.assign_first_coach() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.client_coaches (client_id, coach_id)
  SELECT c.user_id, first.user_id
  FROM public.user_roles c
  CROSS JOIN (
    SELECT user_id FROM public.user_roles WHERE role = 'coach' ORDER BY created_at, id LIMIT 1
  ) first
  WHERE c.role = 'client' AND c.user_id <> first.user_id
    AND (NEW.role = 'coach' OR c.user_id = NEW.user_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles r WHERE r.user_id = c.user_id AND r.role = 'coach'
    )
  ON CONFLICT (client_id) DO NOTHING;
  -- Someone who becomes a coach is no longer a client of one.
  IF NEW.role = 'coach' THEN
    DELETE FROM public.client_coaches WHERE client_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_first_coach() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER user_roles_assign_coach AFTER INSERT ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.assign_first_coach();

-- Everyone who is a client today.
INSERT INTO public.client_coaches (client_id, coach_id)
SELECT c.user_id, first.user_id
FROM public.user_roles c
CROSS JOIN (
  SELECT user_id FROM public.user_roles WHERE role = 'coach' ORDER BY created_at, id LIMIT 1
) first
WHERE c.role = 'client' AND NOT EXISTS (
  SELECT 1 FROM public.user_roles r WHERE r.user_id = c.user_id AND r.role = 'coach'
)
ON CONFLICT (client_id) DO NOTHING;

-- The same rules as before, for own clients only.
DROP POLICY "View own plan" ON public.member_plans;
CREATE POLICY "View own plan" ON public.member_plans FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_my_client(user_id));

DROP POLICY "View check-ins" ON public.check_ins;
CREATE POLICY "View check-ins" ON public.check_ins FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_my_client(user_id));
DROP POLICY "Coaches review check-ins" ON public.check_ins;
CREATE POLICY "Coaches review check-ins" ON public.check_ins FOR UPDATE TO authenticated
  USING (public.is_my_client(user_id))
  WITH CHECK (reviewed_by = auth.uid() AND public.is_my_client(user_id));

DROP POLICY "View check-in photos" ON storage.objects;
CREATE POLICY "View check-in photos" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'checkin-photos'
    AND ((storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.client_coaches c
        WHERE c.client_id::text = (storage.foldername(name))[1] AND public.is_my_client(c.client_id)
      ))
  );

DROP POLICY "Coaches view coached clients' assessments" ON public.assessments;
CREATE POLICY "Coaches view coached clients' assessments" ON public.assessments FOR SELECT TO authenticated
  USING (
    consent_version <> '2026.08-v1'
    AND public.is_my_client(user_id)
    AND EXISTS (
      SELECT 1 FROM public.member_plans m
      WHERE m.user_id = assessments.user_id AND m.monthly_amount >= 45
        AND (m.valid_until IS NULL OR m.valid_until > now())
    )
  );

DROP POLICY "Users view their own log notes" ON public.client_log_notes;
CREATE POLICY "Users view their own log notes" ON public.client_log_notes FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_my_client(user_id));

DROP POLICY "Coaches post coach notes" ON public.coach_notes;
CREATE POLICY "Coaches post coach notes" ON public.coach_notes FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = coach_id AND EXISTS (
      SELECT 1 FROM public.client_log_notes n
      WHERE n.id = client_log_note_id AND public.is_my_client(n.user_id)
    )
  );
DROP POLICY "Coaches view all coach notes" ON public.coach_notes;
CREATE POLICY "View coach notes" ON public.coach_notes FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.client_log_notes n
      WHERE n.id = client_log_note_id
        AND (n.user_id = auth.uid() OR public.is_my_client(n.user_id))
    )
  );

DROP POLICY "View progress" ON public.client_daily_progress;
CREATE POLICY "View progress" ON public.client_daily_progress FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_my_client(user_id));

DROP POLICY "Clients view own plan" ON public.client_plans;
CREATE POLICY "Clients view own plan" ON public.client_plans FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.is_my_client(client_id));
DROP POLICY "Coaches insert plans" ON public.client_plans;
CREATE POLICY "Coaches insert plans" ON public.client_plans FOR INSERT TO authenticated
  WITH CHECK (public.is_my_client(client_id));
DROP POLICY "Coaches update plans" ON public.client_plans;
CREATE POLICY "Coaches update plans" ON public.client_plans FOR UPDATE TO authenticated
  USING (public.is_my_client(client_id)) WITH CHECK (public.is_my_client(client_id));

DROP POLICY "View schedule" ON public.client_schedule;
CREATE POLICY "View schedule" ON public.client_schedule FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.is_my_client(client_id));
DROP POLICY "Coaches add schedule" ON public.client_schedule;
CREATE POLICY "Coaches add schedule" ON public.client_schedule FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = coach_id AND public.is_my_client(client_id));
DROP POLICY "Coaches edit schedule" ON public.client_schedule;
CREATE POLICY "Coaches edit schedule" ON public.client_schedule FOR UPDATE TO authenticated
  USING (public.is_my_client(client_id)) WITH CHECK (public.is_my_client(client_id));
DROP POLICY "Coaches remove schedule" ON public.client_schedule;
CREATE POLICY "Coaches remove schedule" ON public.client_schedule FOR DELETE TO authenticated
  USING (public.is_my_client(client_id));

DROP POLICY "Participants create their conversations" ON public.conversations;
CREATE POLICY "Participants create their conversations" ON public.conversations FOR INSERT TO authenticated
  WITH CHECK (
    (auth.uid() = client_id AND public.has_coaching() AND EXISTS (
      SELECT 1 FROM public.client_coaches c
      WHERE c.client_id = auth.uid() AND c.coach_id = conversations.coach_id
    ))
    OR (auth.uid() = coach_id AND public.is_my_client(client_id))
  );
DROP POLICY "Participants send messages" ON public.messages;
CREATE POLICY "Participants send messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND ((c.client_id = auth.uid() AND public.has_coaching())
          OR (c.coach_id = auth.uid() AND public.is_my_client(c.client_id)))
    )
  );

DROP POLICY "View bookings" ON public.session_bookings;
CREATE POLICY "View bookings" ON public.session_bookings FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.is_my_client(client_id));
DROP POLICY "Coaches answer bookings" ON public.session_bookings;
CREATE POLICY "Coaches answer bookings" ON public.session_bookings FOR UPDATE TO authenticated
  USING (status IN ('requested', 'confirmed') AND public.is_my_client(client_id))
  WITH CHECK (
    coach_id = auth.uid() AND status IN ('confirmed', 'declined', 'cancelled')
    AND public.is_my_client(client_id)
  );

-- Only the client's own coach's full times matter to them.
CREATE OR REPLACE FUNCTION public.full_sessions() RETURNS SETOF timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT b.starts_at FROM public.session_bookings b
  JOIN public.client_coaches c ON c.coach_id = b.coach_id AND c.client_id = auth.uid()
  WHERE b.status = 'confirmed' AND b.starts_at > now() AND public.has_booking()
  GROUP BY b.starts_at HAVING count(*) >= 2
$$;

-- When a coach trains people. Without a row the app suggests its own times.
CREATE FUNCTION public.are_start_times(_times text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT coalesce(bool_and(t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'), true) FROM unnest(_times) t
$$;
CREATE TABLE public.coach_hours (
  coach_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  -- 0 is Sunday.
  days smallint[] NOT NULL CHECK (days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  times text[] NOT NULL CHECK (cardinality(times) <= 24 AND public.are_start_times(times)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.coach_hours FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.coach_hours TO authenticated;
GRANT ALL ON public.coach_hours TO service_role;
ALTER TABLE public.coach_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View own coach's hours" ON public.coach_hours FOR SELECT TO authenticated
  USING (auth.uid() = coach_id OR EXISTS (
    SELECT 1 FROM public.client_coaches c
    WHERE c.client_id = auth.uid() AND c.coach_id = coach_hours.coach_id
  ));
CREATE POLICY "Coaches set own hours" ON public.coach_hours FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = coach_id AND public.has_role(auth.uid(), 'coach'));
CREATE POLICY "Coaches change own hours" ON public.coach_hours FOR UPDATE TO authenticated
  USING (auth.uid() = coach_id)
  WITH CHECK (auth.uid() = coach_id AND public.has_role(auth.uid(), 'coach'));
CREATE TRIGGER coach_hours_updated BEFORE UPDATE ON public.coach_hours
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
