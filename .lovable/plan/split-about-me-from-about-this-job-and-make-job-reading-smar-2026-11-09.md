# Split "about me" from "about this job", and make job reading smarter

## The idea
Today every job page has a large "Application notes" block (target salary, referral, themes, notes) that mostly repeats the same answers for every job. We separate:

- **About you (set once, reused everywhere):** target salary, work preferences, values and strengths you want to emphasise, a standing pitch. Lives in a new "Preferences" area on the Career page.
- **About this job (from the posting):** a structured breakdown of what the company offers and wants.
- **Your notes for this job (optional, tucked away):** only truly job-specific things — who referred you, deadline, contacts, private notes — behind a small button instead of a big form.

## What you'll see

### 0. Job page split into tabs
Each job (e.g. Influencer Marketing at Jollyroom) keeps a short header (title, company, status, link to posting) and then four separate tabs:
- **Job details** — the structured posting breakdown (section 2).
- **Resume** — template choice, entries for this role, generate, preview and downloads.
- **Cover letter** — placeholder for now ("coming next"), ready for the cover letter step.
- **Notes & contacts** — referral, deadline, contacts, private notes (section 3).

The open tab is remembered in the page address, so links and refresh land on the same tab.

### 1. Career page — new "Your preferences" card
- Target salary (and currency), preferred work style (remote / hybrid / on-site), locations, notice period.
- Values and strengths to emphasise (tags), a short personal pitch.
- Optionally pre-filled from your CV summary; always editable.

### 2. Job page — a structured posting breakdown
When you read a link or paste text, the AI fills richer, clearly separated sections (copied from the posting only, left blank if not stated):
- **Role at a glance:** title, company, team, level, location, work style, employment type, posted salary range, deadline.
- **What you'll do:** key responsibilities.
- **Must-haves** vs **Nice-to-haves** (instead of one flat requirements list).
- **Skills & tools** they mention.
- **About the company:** stated mission, values, culture, benefits.
- **How to apply:** steps, contact named in the posting (only if written there).

Each section is a compact, collapsible card. Requirements become two short lists with clear labels.

### 3. Notes & contacts tab (replaces the big "Application notes" block)
- Referral / source, deadline override, contacts, private notes, and an optional "salary for this role" override that falls back to your preference.
- Compact layout; no longer shown alongside the job description or resume.

### 4. Smarter reading of pasted content
- If you paste the whole web page (menus, cookie banners, other listings), the AI is told to ignore that noise and isolate the one job.
- Link reading first looks for the structured job data many sites embed, then falls back to the page text, then asks you to paste.
- Existing jobs get a "Re-read posting" button to fill the new sections from their saved text.

### Later (not in this step)
Fit analysis and cover letters will combine: your preferences + career entries + this job's breakdown + your job notes.

## Technical details
- Migration (additive): new `user_preferences` table (one row per user, RLS-owned, grants) with salary_target, salary_currency, work_style, preferred_locations[], notice_period, emphasis_themes[], pitch.
- Jobs: add nullable/defaulted columns `salary_range`, `work_style`, `employment_type`, `responsibilities[]`, `must_haves[]`, `nice_to_haves[]`, `skills[]`, `company_about`, `company_values[]`, `benefits[]`, `apply_steps`. Backfill `must_haves` from `requirements`. Keep `salary_target`, `company_themes` as per-job overrides (comment them as optional overrides).
- `extractJob` in `src/lib/ai.functions.ts`: expanded JSON schema + noise-isolation instructions; JSON-LD `JobPosting` detection before HTML stripping; new `reextractJob({ jobId })` server fn.
- New `src/components/job-breakdown.tsx`; `jobs.$id.tsx` restructured into shadcn Tabs with a `tab` search param (details | resume | cover-letter | notes); resume UI extracted into its own component; `job-dossier.tsx` becomes the Notes tab; new preferences card in `career-editor` area.
- Pure helper for JSON-LD parsing with a small test.
