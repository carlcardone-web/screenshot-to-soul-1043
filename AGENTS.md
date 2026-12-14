<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Career consultation uses AI Elements and one owner-scoped persisted message.parts conversation; an authenticated streaming HTTP route adapts Gateway events, and explicit approval is the only career-entry write path so chat cannot silently change facts.
- Signed-in workspaces use the fluid workspace utility while onboarding retains the narrow page utility; evidence groups and posting sections use desktop columns, and resume previews keep document proportions for readability.
- Career add/edit/import review shares the type-keyed career-fields configuration and CareerEntryForm; hidden nonempty fields remain editable and type switches preserve values to prevent data loss.
- Publication bibliography stays in dedicated nullable career-entry fields and shared evidence/layout projections; journals are not employers and authorship is never inferred from research employment.
- Career entry location metadata lives in city/country columns; use the pure career-location normalizer on imports and saves to remove exact duplicate headers without erasing geographic work facts.
- AI calls (CV parsing, job extraction, resume generation) live in `src/lib/ai.functions.ts` as auth-protected server functions using the Lovable AI Gateway — the stack forbids new edge functions.
- Resume safeguard: every generated bullet is passed through `validateResume` in `src/lib/resume.ts` server-side before saving; keep it pure and covered by `src/test/resume-validate.test.ts`.
- Signed-in pages sit under the client-only `_app` layout because the session lives in browser storage.
- Use the pure career grouping helper for saved entries and import review ordering so type changes and all import formats share the same grouping rules.
- Resume previews and exports share the pure resume-layout projection; company/title/date headers come only from cited career entries, and template choice is remembered per job in browser storage without changing generated content.
- The resume header uses the target job title, not the profile's current headline; historical experience titles remain source-derived.
- Role-specific exclusions are remembered per user and job in browser storage; the shared selection helper filters preview/export, and generation validates citations against selected RLS-owned entries only.
- Job dossier data (notes, salary, referral, deadline, themes) lives on jobs; contacts in job_contacts and cover letters in cover_letters, both RLS-owned and cascading with the job, so later fit analysis and cover letters read one per-job context.
- Reusable applicant context (salary target, work style, themes, pitch) lives once per user in user_preferences; jobs hold the structured posting breakdown plus only job-specific notes/overrides, so AI features merge both without duplication.
- Job extraction prefers embedded schema.org JobPosting data (pure `src/lib/job-posting.ts`) before page text; the job page is split into Details/Resume/Cover letter/Notes tabs via a `tab` search param.
- Fit analysis is stored per job in fit_analyses; pure `src/lib/fit.ts` validates citations (uncited matches become not found), compares logistics by fixed rules, and hashes inputs for staleness — covered by `src/test/fit.test.ts`.

- Resume section headings are derived from cited entry types via pure `src/lib/resume-sections.ts` (server after validation and in layout), so AI headings can never misplace content.
- Cover letters use pure `src/lib/cover-letter.ts` (standard greeting/opening/cited body/motivation/closing); body paragraphs must cite selected entries or are dropped, and the greeting only names a saved job contact.
- Resume edits never mutate a version: each edit saves a new resumes row (parent_id, edited) validated by pure `src/lib/resume-edit.ts` so lines keep their parent-cited sources; career entries change only via explicit Update/Save-as-new in the line panel.
- Resume inline edits (header, entry title/company/dates, headings, lines) are per-version display overrides in content_json (header_overrides/field_overrides) validated by validateDraft; career entries are never changed by them.
