CREATE TABLE public.resume_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resume_folders TO authenticated;
GRANT ALL ON public.resume_folders TO service_role;
ALTER TABLE public.resume_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own resume folders" ON public.resume_folders FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE INDEX resume_folders_user_id_idx ON public.resume_folders (user_id, created_at);

ALTER TABLE public.resumes
  ADD COLUMN parent_id uuid REFERENCES public.resumes(id) ON DELETE SET NULL,
  ADD COLUMN label text,
  ADD COLUMN edited boolean NOT NULL DEFAULT false,
  ADD COLUMN folder_id uuid REFERENCES public.resume_folders(id) ON DELETE SET NULL,
  ADD COLUMN template text,
  ADD COLUMN saved_at timestamptz;
CREATE INDEX resumes_parent_id_idx ON public.resumes (parent_id);
CREATE INDEX resumes_folder_id_idx ON public.resumes (folder_id);
CREATE INDEX resumes_user_saved_idx ON public.resumes (user_id, saved_at desc);