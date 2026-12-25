CREATE TABLE public.assessments (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  goal TEXT NOT NULL,
  sport TEXT NOT NULL DEFAULT '',
  age INTEGER NOT NULL,
  weight NUMERIC NOT NULL,
  height NUMERIC NOT NULL,
  activity_level TEXT NOT NULL,
  sleep_hours NUMERIC NOT NULL,
  body_type TEXT NOT NULL,
  injuries TEXT NOT NULL DEFAULT '',
  joint_issues TEXT[] NOT NULL DEFAULT '{}',
  fractures TEXT NOT NULL DEFAULT '',
  asthma TEXT NOT NULL DEFAULT '',
  medication TEXT NOT NULL DEFAULT '',
  other_conditions TEXT NOT NULL DEFAULT '',
  consent_version TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessments TO authenticated;
GRANT ALL ON public.assessments TO service_role;

ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own assessment"
  ON public.assessments FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_assessments_updated_at
  BEFORE UPDATE ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();