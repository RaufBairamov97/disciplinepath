CREATE TABLE public.client_daily_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  weight numeric,
  checkin_rating numeric,
  workouts_completed integer NOT NULL DEFAULT 0,
  workouts_planned integer NOT NULL DEFAULT 0,
  kcal integer NOT NULL DEFAULT 0,
  kcal_target integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
GRANT SELECT, INSERT, UPDATE ON public.client_daily_progress TO authenticated;
GRANT ALL ON public.client_daily_progress TO service_role;
ALTER TABLE public.client_daily_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View progress" ON public.client_daily_progress FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Clients add own progress" ON public.client_daily_progress FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Clients update own progress" ON public.client_daily_progress FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER client_daily_progress_updated BEFORE UPDATE ON public.client_daily_progress
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();