# Editable resume drafts, saved CV library and folders

## What you get
1. **One editing panel per line (edit + Improve with AI together)** – hovering a line on the Resume tab (summary, bullet or section title) highlights it. Clicking opens a side panel for that line, with:
   - **Summary / bullet text** with a pencil to rewrite it
   - **Section title** with a pencil (it changes only the label shown on this CV; placement still follows the entry type)
   - **Improve with AI** (sparkle icon), which suggests rewrites based on this job's fit analysis (Demonstrated/Transferable matches and must-haves first). It never fills a "Not found" gap. You Accept or Dismiss each suggestion
   - **Sources**: the career entries behind the line, each with an "Edit entry" button
   Saving in the panel creates a new **draft version** of this job's CV. Cover letters are never touched.
2. **Edit the career entry from the same panel** – "Edit entry" opens the usual career form, pre-filled. You then choose:
   - **Update existing entry** – this changes the source in Career, so it affects future CVs and fit analyses
   - **Save as new entry** – adds a new career entry and keeps the original as it is
   Nothing is written to Career without one of these clicks. A line's text edit alone never changes Career.
3. **Sources stay intact** – a rephrased line keeps the entries it came from. Company, title and dates come from career entries. Edited lines show an "edited" tag. An AI suggestion that cites entries outside the line's sources is dropped.
4. **Save to your CV library** – a "Save to library" button names the current version (for example "Jollyroom – influencer v2") and files it. A new **Resumes** page lists every saved CV across jobs, sorted by job and date. There you can:
   - create, rename and delete folders, and move CVs between them
   - open a saved CV to edit it (the same line editor), or download it as PDF/DOCX with its template
   - see which job it belongs to and which version it is
5. **Version history per job** – on the Resume tab, a version picker shows generated and edited drafts, so you can go back to an earlier one. Regenerating still creates a fresh version and never overwrites your edits.

## Rules
- Editing a line changes only the CV version. Career entries change only through the explicit Update existing / Save as new choice; cover letters are never changed.
- Sources are fixed: an edited or AI-improved line keeps its source entries, and the existing safeguard still removes any line without valid sources.
- Empty edited text removes the line. Removed lines can be restored from the previous version.

## Technical details
- Database (additive): `resumes` gets nullable `parent_id`, `label`, `edited boolean default false`, `folder_id`. A new `resume_folders` table (id, user_id, name, created_at), owner-scoped with RLS and grants, and an index on (user_id). Folder delete sets `folder_id` to null, so the CVs are kept.
- Pure `src/lib/resume-edit.ts`: `applyBulletEdit`, `removeBullet`, `reorderBullets`, `applySuggestion`. Each keeps the original `source_entry_ids` and then runs `validateResume`. Covered by `src/test/resume-edit.test.ts` (sources immutable, empty text removes the line, foreign citations rejected).
- `saveResumeDraft` server fn (requireSupabaseAuth): validates the content against the parent's source ids and the user's entries, then inserts the next version with `edited=true` and `parent_id`.
- `suggestResumeEdits` server fn in `ai.functions.ts`: input is the resume, the selected entries and the stored `fit_analyses` content. Output is per-line rewrites; anything that changes sources is dropped.
- Line panel: a right-side Sheet on desktop, a bottom sheet on mobile. It reuses CareerEntryForm with two save actions (update by id via RLS, or insert).
- UI: `EditableLine` wraps `SourcedLine` in `ResumePreview` through `renderBullet`. There is a version select on the Resume tab, and a new `src/routes/_app/resumes.tsx` (folders sidebar + list, using the fluid workspace) linked in the app nav. Exports reuse the existing layout projection.
- AGENTS.md: add a rule that resume edits create versions with immutable sources.
