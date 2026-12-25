CREATE TABLE public.motivational_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_text text NOT NULL CHECK (char_length(btrim(quote_text)) BETWEEN 3 AND 500),
  author text NOT NULL DEFAULT 'DP' CHECK (char_length(btrim(author)) BETWEEN 1 AND 100),
  category text NOT NULL CHECK (category IN ('discipline_acronym', 'power_statement', 'daily_quote')),
  display_date date UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.motivational_quotes TO anon, authenticated;
GRANT ALL ON public.motivational_quotes TO service_role;

ALTER TABLE public.motivational_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active motivational quotes"
ON public.motivational_quotes
FOR SELECT
TO anon, authenticated
USING (is_active = true);

CREATE TRIGGER update_motivational_quotes_updated_at
BEFORE UPDATE ON public.motivational_quotes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX motivational_quotes_active_rotation_idx
ON public.motivational_quotes (is_active, category, display_date, id);

INSERT INTO public.motivational_quotes (quote_text, author, category, display_date, is_active) VALUES
  ('Decide once, so you do not negotiate daily.', 'DP', 'discipline_acronym', NULL, true),
  ('Intent beats motivation. Show up anyway.', 'DP', 'discipline_acronym', NULL, true),
  ('Structure your day before it structures you.', 'DP', 'discipline_acronym', NULL, true),
  ('Consistency compounds. Boring is the plan.', 'DP', 'discipline_acronym', NULL, true),
  ('Push the last rep. That is the one that pays.', 'DP', 'discipline_acronym', NULL, true),
  ('No zero days.', 'DP', 'power_statement', NULL, true),
  ('The plan does not work until you do.', 'DP', 'power_statement', NULL, true),
  ('Action first. Feelings follow.', 'DP', 'power_statement', NULL, true),
  ('You already know what today needs.', 'DP', 'power_statement', NULL, true),
  ('Discipline is the only supplement that never runs out.', 'DP', 'daily_quote', NULL, true),
  ('You do not need more hype. You need one more honest rep.', 'DP', 'daily_quote', NULL, true),
  ('Track it, or it did not happen.', 'DP', 'daily_quote', NULL, true),
  ('Rest is part of the work. Earn it, then take it.', 'DP', 'daily_quote', NULL, true),
  ('The scale is data, not a verdict.', 'DP', 'daily_quote', NULL, true),
  ('Show up on the day you least want to. That is the whole game.', 'DP', 'daily_quote', NULL, true),
  ('Small, repeated, unglamorous. That is how bodies change.', 'DP', 'daily_quote', NULL, true),
  ('Your goal does not care how you feel at 6am.', 'DP', 'daily_quote', NULL, true);