ALTER TABLE public.jobs
  ADD COLUMN salary_range text,
  ADD COLUMN work_style text,
  ADD COLUMN employment_type text,
  ADD COLUMN responsibilities text[] NOT NULL DEFAULT '{}',
  ADD COLUMN must_haves text[] NOT NULL DEFAULT '{}',
  ADD COLUMN nice_to_haves text[] NOT NULL DEFAULT '{}',
  ADD COLUMN skills text[] NOT NULL DEFAULT '{}',
  ADD COLUMN company_about text,
  ADD COLUMN company_values text[] NOT NULL DEFAULT '{}',
  ADD COLUMN benefits text[] NOT NULL DEFAULT '{}',
  ADD COLUMN apply_steps text,
  ADD COLUMN posting_deadline text;
UPDATE public.jobs SET must_haves = requirements WHERE cardinality(must_haves) = 0;
COMMENT ON COLUMN public.jobs.salary_target IS 'Optional per-job override of user_preferences.salary_target';
COMMENT ON COLUMN public.jobs.company_themes IS 'Optional per-job override of user_preferences.emphasis_themes';

CREATE TABLE public.user_preferences (
  user_id uuid PRIMARY KEY,
  salary_target text,
  work_style text,
  preferred_locations text[] NOT NULL DEFAULT '{}',
  notice_period text,
  emphasis_themes text[] NOT NULL DEFAULT '{}',
  pitch text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_preferences TO authenticated;
GRANT ALL ON public.user_preferences TO service_role;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own preferences" ON public.user_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);