ALTER TABLE public.jobs
  ADD COLUMN notes text,
  ADD COLUMN salary_target text,
  ADD COLUMN referral_source text,
  ADD COLUMN deadline date,
  ADD COLUMN company_themes text[] NOT NULL DEFAULT '{}';

CREATE TABLE public.job_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text,
  relationship text NOT NULL DEFAULT 'recruiter',
  email text,
  link text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_contacts TO authenticated;
GRANT ALL ON public.job_contacts TO service_role;
ALTER TABLE public.job_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own contacts" ON public.job_contacts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX job_contacts_job_id_idx ON public.job_contacts(job_id);

CREATE TABLE public.cover_letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.job_contacts(id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1,
  content_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cover_letters TO authenticated;
GRANT ALL ON public.cover_letters TO service_role;
ALTER TABLE public.cover_letters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own cover letters" ON public.cover_letters FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);