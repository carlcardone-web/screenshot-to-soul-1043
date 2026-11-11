ALTER TYPE public.career_entry_type ADD VALUE IF NOT EXISTS 'appearance';
ALTER TYPE public.career_entry_type ADD VALUE IF NOT EXISTS 'volunteer';
ALTER TABLE public.career_entries ADD COLUMN IF NOT EXISTS appearance_role text, ADD COLUMN IF NOT EXISTS appearance_link text;