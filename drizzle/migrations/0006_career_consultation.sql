CREATE TABLE public.career_consultations (
 user_id uuid PRIMARY KEY,
 messages jsonb NOT NULL DEFAULT '[]'::jsonb,
 proposals jsonb NOT NULL DEFAULT '[]'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_consultations TO authenticated;
GRANT ALL ON public.career_consultations TO service_role;
ALTER TABLE public.career_consultations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own consultation" ON public.career_consultations FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());