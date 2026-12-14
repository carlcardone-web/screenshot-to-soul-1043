# Editable resume drafts, saved CV library and folders

## What you get
1. **Edit any line in place** – on the Resume tab, hovering a line (summary, bullet) or a section title shows a pencil. Clicking opens a small inline editor to fine-tune the wording. Saving creates a new **draft version** of this job's CV (v3 → v4 draft). Your career entries and cover letters are never touched.
2. **Sources stay locked** – each line keeps the career entries it came from. You can rephrase, reorder or remove lines, but you cannot change or add sources. Company, title and dates stay pulled from your career entries. An edited line shows a small "edited" tag, and hovering it still shows where the facts came from.
3. **Improve with AI** – each line gets an "Improve" option, and the whole resume gets a "Suggest improvements" button. Suggestions use this job's fit analysis: they stress Demonstrated and Transferable matches and the must-haves. The AI never fills a "Not found" gap with something made up. Each suggestion appears beside the current text with Accept / Dismiss and keeps the original sources. A suggestion that would cite entries outside the line's sources is dropped.
4. **Save to your CV library** – a "Save to library" button names the current version (for example "Jollyroom – influencer v2") and files it. A new **Resumes** page lists every saved CV across jobs, sorted by job and date. There you can:
   - create, rename and delete folders, and move CVs between them
   - open a saved CV to edit it (the same line editor), or download it as PDF/DOCX with its template
   - see which job it belongs to and which version it is
5. **Version history per job** – on the Resume tab, a version picker shows generated and edited drafts, so you can go back to an earlier one. Regenerating still creates a fresh version and never overwrites your edits.

## Rules
- Editing changes only the CV version, never the career entries or cover letters.
- Sources are fixed: an edited or AI-improved line keeps its source entries, and the existing safeguard still removes any line without valid sources.
- Empty edited text removes the line. Removed lines can be restored from the previous version.

## Technical details
- Database (additive): `resumes` gets nullable `parent_id`, `label`, `edited boolean default false`, `folder_id`. A new `resume_folders` table (id, user_id, name, created_at), owner-scoped with RLS and grants, and an index on (user_id). Folder delete sets `folder_id` to null, so the CVs are kept.
- Pure `src/lib/resume-edit.ts`: `applyBulletEdit`, `removeBullet`, `reorderBullets`, `applySuggestion`. Each keeps the original `source_entry_ids` and then runs `validateResume`. Covered by `src/test/resume-edit.test.ts` (sources immutable, empty text removes the line, foreign citations rejected).
- `saveResumeDraft` server fn (requireSupabaseAuth): validates the content against the parent's source ids and the user's entries, then inserts the next version with `edited=true` and `parent_id`.
- `suggestResumeEdits` server fn in `ai.functions.ts`: input is the resume, the selected entries and the stored `fit_analyses` content. Output is per-line rewrites; anything that changes sources is dropped.
- UI: `EditableLine` wraps `SourcedLine` in `ResumePreview` through `renderBullet`. There is a version select on the Resume tab, and a new `src/routes/_app/resumes.tsx` (folders sidebar + list, using the fluid workspace) linked in the app nav. Exports reuse the existing layout projection.
- AGENTS.md: add a rule that resume edits create versions with immutable sources.
