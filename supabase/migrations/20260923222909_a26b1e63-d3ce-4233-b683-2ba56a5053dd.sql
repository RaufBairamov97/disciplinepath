CREATE TABLE public.client_plans (
  client_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_by uuid REFERENCES auth.users(id),
  workout_plan jsonb NOT NULL DEFAULT '[]'::jsonb,
  nutrition_plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  coach_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_plans TO authenticated;
GRANT ALL ON public.client_plans TO service_role;
ALTER TABLE public.client_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clients view own plan" ON public.client_plans FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Coaches insert plans" ON public.client_plans FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Coaches update plans" ON public.client_plans FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER client_plans_updated BEFORE UPDATE ON public.client_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.client_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  coach_id uuid NOT NULL REFERENCES auth.users(id),
  title text NOT NULL,
  kind text NOT NULL DEFAULT 'session',
  starts_at timestamptz NOT NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_schedule TO authenticated;
GRANT ALL ON public.client_schedule TO service_role;
ALTER TABLE public.client_schedule ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View schedule" ON public.client_schedule FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Coaches add schedule" ON public.client_schedule FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = coach_id AND (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin')));
CREATE POLICY "Coaches edit schedule" ON public.client_schedule FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Coaches remove schedule" ON public.client_schedule FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'coach') OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER client_schedule_updated BEFORE UPDATE ON public.client_schedule
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();