CREATE TABLE public.fit_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL UNIQUE REFERENCES public.jobs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  content_json jsonb NOT NULL,
  inputs_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fit_analyses TO authenticated;
GRANT ALL ON public.fit_analyses TO service_role;
ALTER TABLE public.fit_analyses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own fit analyses" ON public.fit_analyses FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);