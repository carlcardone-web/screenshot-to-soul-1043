# Predictable resume sections + Appearances and Volunteering

## Why roles ended up under Skills
When a resume is generated, the AI writes each section heading itself and assigns lines freely. The safeguard only checks that every line cites a real career entry; it never checks that a line citing a **Role** sits in an experience section. So a role can legally land under "Skills".

## Guardrails: each line goes where its source entry belongs
Fixed resume structure, decided by entry type, not by the AI:

| Career entry type | Resume section |
| --- | --- |
| Role | Experience |
| Voluntary work (new) | Volunteering |
| Education | Education |
| Achievement | Achievements |
| Certification | Certifications |
| Publication | Publications |
| Appearance (new) | Appearances |
| Skill, Tool | Skills (tools shown together with skills) |

Rules:
- The AI chooses which entries to include, their order within a section and how to phrase them. It no longer invents headings.
- After generation, every line is placed in the section of the entry it cites. A role line labelled "Skills" is moved to Experience, never dropped.
- A line citing entries of different types (e.g. a role plus a skill) goes to the most structured type: Role > Voluntary work > Education > Certification > Publication > Appearance > Achievement > Skill/Tool. Skills used in a role stay as that role's bullet.
- Skills/Tools section lists only skill and tool names (short items), never job titles or employer sentences.
- Section order is fixed per template (Experience first; Sidebar keeps short sections in the side column), so every resume reads the same way.
- Existing saved resumes are not rewritten; the corrected structure applies on next generation. Previews of old resumes also regroup lines by source type so misplaced roles display correctly without changing wording.

### Things worth considering
- **Correct source data matters most.** If a role was saved as a Skill in Career, the guardrail will faithfully put it under Skills. Emmy's entries should be checked once on the Career page.
- **Achievements tied to a job:** kept in Achievements by default rather than guessing which employer they belong to (consistent with the no-invention rule).
- **Empty sections are hidden**, and headings stay in English for consistency.

## New Career sections
**Appearances** — talks, podcasts, panels, media interviews, conference presentations.
Fields: title of talk/episode, event or outlet, date, your role (speaker, panellist, guest, interviewee), description, link; city/country optional.

**Voluntary work** — unpaid roles and community work, laid out like a role.
Fields: role, organisation, start and end dates, responsibilities and impact, measurable results, city/country.

Both get their own group on the Career page, appear in add/edit, CV upload review and Work Consultation, and only the name is required. CV import recognises them only when the source clearly says so (e.g. "Volunteer", "Speaker at…"); existing entries are not moved automatically.

## Technical details
- Additive migration: add `appearance` and `volunteer` to the career entry type enum; nullable `appearance_role` and `appearance_link` (reuse organisation=event/outlet, period_start=date). Existing grants/RLS unchanged.
- Extend `CAREER_TYPES`, labels, `CAREER_FIELDS`, consultation schema, CV-parse schema/prompt and evidence projection.
- New pure `src/lib/resume-sections.ts`: `SECTION_BY_TYPE`, precedence, fixed order, and `placeBullets(sections, entries)` called server-side right after `validateResume` in resume generation, and in `buildResumeLayout` for display. Treat volunteer like role for headers (title/organisation/dates).
- Generation prompt: model returns bullets with citations (heading optional/ignored); Skills bullets limited to skill/tool sources.
- Tests: role cited under "Skills" moves to Experience; mixed-type precedence; skill section rejects role sources; fixed order; new types group and appear in forms; volunteer gets a structured header.
- Update AGENTS.md rule: resume sections are derived from cited entry types.
