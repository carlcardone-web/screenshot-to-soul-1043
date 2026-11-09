# Grounded fit analysis inside the Job details tab

## What you'll see
At the top of each job's **Job details** tab, a compact **Fit analysis** card sits above the posting breakdown. It has no percentage score. It has three parts:

1. **Requirements check.** Each must-have and nice-to-have gets a label:
   - **Demonstrated**: links to the career entries that prove it. Hover a source to see where it came from.
   - **Transferable**: related experience, with one line on why it carries over.
   - **Not found in your entries**: an honest gap, with an "Add career entry" link in case you left something out.
   A short count summarises the results, for example "Must-haves: 5 demonstrated, 1 transferable, 1 not found".
2. **Practical fit.** The posting is compared side by side with your preferences: work style, location, salary, deadline vs notice period. Each row shows Matches, Conflict, or Not stated. These comparisons follow fixed rules. The AI does not judge them.
3. **Angles to use.** Two or three talking points that connect your pitch and strengths to what the job needs, each citing its career entries. There is also one honest way to frame each gap without making things up.

Buttons: "Run fit check" the first time, then "Re-run" with a "last checked" date. If you've changed your career entries, preferences or the job since the last check, a small "out of date" note appears.

## Accuracy rules
- A requirement can only be marked Demonstrated or Transferable if it cites real career entries that belong to you. Citations that aren't valid are removed on the server, and that requirement becomes "Not found".
- Talking points without valid sources are removed, the same way the resume safeguard works.
- Practical fit is never guessed: if the posting or your preferences don't say, it shows "Not stated".

## Technical details
- Migration: `fit_analyses` table (job_id unique, user_id, content_json, inputs_hash, created_at). Rows are owned by the user through row-level security, deleted along with their job, and get grants.
- New pure `src/lib/fit.ts`:
  - `validateFit(raw, allowedEntryIds)` downgrades uncited matches and drops uncited angles.
  - `compareLogistics(job, prefs)` is a fixed-rules comparison of work style, location, salary and deadline.
  - `fitInputsHash` detects stale results.
  - Covered by `src/test/fit.test.ts`.
- `analyzeFit({ jobId })` in `src/lib/ai.functions.ts` is protected by sign-in. It reads the job, career entries and preferences through row-level security, uses a strict JSON schema, validates the result, then saves it.
- New `src/components/job-fit.tsx`, rendered at the top of the Details tab in `jobs.$id.tsx`.
- Record the rule in AGENTS.md.
