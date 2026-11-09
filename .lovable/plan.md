# Career forms tailored to each entry type

## What each entry should contain

The form changes with the selected type, rather than asking for employer, dates and location on everything.

| Type | Main fields | Optional supporting details |
| --- | --- | --- |
| **Role** | Job title, company, start and end dates, responsibilities and accomplishments | City, country, measurable results, keywords |
| **Achievement** | Achievement name, what you did and the outcome | Company or context, date or period, measurable result, city/country where relevant, keywords |
| **Education** | Degree or programme, institution, start and end dates, study details | City, country, specialisation, thesis and grade within study details, keywords |
| **Skill** | Skill name, evidence of how you have used it | Keywords |
| **Tool** | Tool name, how you used it and for what | Keywords |
| **Certification** | Certification name, issuing organisation, issue date | Expiry date, credential details, keywords |

“Main fields” means the fields shown prominently, not that every field becomes mandatory. Only the entry name is required; unknown dates and missing details stay blank.

### Examples from your CV
- **Role:** Account Executive at Mentimeter, Oct 2025–Present, with your sales responsibilities and quota results.
- **Achievement:** Quota outperformance, supported by 271% of ramp quota and 118% of full quota.
- **Education:** MSc Innovation at Linnaeus University, with specialisation and thesis details; no invented dates.
- **Skill:** MEDDPICC, with your training and use in end-to-end sales cycles as evidence.
- **Tool:** Salesforce, with usage details only if you supply them; the CV names the tool but does not explain its use.
- **Certification:** A credential actually awarded by an issuer. MEDDPICC training alone must not become an invented certification.

### Research papers and academic work
- Education describes degrees, programmes and their thesis work, not a general list of published papers.
- Research employment belongs under Role, with responsibilities and contributions.
- With the current six types, an authored or co-authored paper can be an Achievement: title as the entry name, journal/publisher as organisation, publication date in the date fields, and authorship/contribution plus citation or DOI/link in the description. Do not infer authorship merely from participation in a research lab.
- For someone with several papers, a dedicated Publications type would provide a clearer collection with paper title, authors, journal or conference, publication date, DOI/link and personal contribution. Adding this type is a separate scope decision to settle before implementing the forms.

## Form changes
- Apply the same type-specific form to adding entries, editing saved entries and reviewing uploaded CV proposals, including onboarding.
- Use clear, type-specific labels and examples, with more room for responsibilities and evidence.
- Skills and tools no longer show routine company, date, location or result fields. Education does not ask for a sales-style metric.
- Keep keywords optional for every type. Do not introduce skill ratings or self-assessed scores.
- Keep role and education city/country separate from descriptions.

## Preserve your information
- Keep all existing career entries, IDs, citations and preferences intact. This change does not reimport your CV.
- Changing an entry's type must not clear its values.
- If an entry already contains details outside its usual form, show them in a compact “Additional details” section so they remain editable rather than silently disappearing.
- Continue letting users save incomplete but named entries, without fabricating supporting evidence.

## Technical approach
- Use a shared browser-safe field configuration keyed by the existing six career entry types.
- Keep the existing career-entry columns and AI import format. Map type-specific labels onto those fields: company/institution/issuer use organisation; evidence/use/study details use description; certification issue/expiry use the date fields.
- Reuse the existing grouping and location-normalisation helpers on saves and CV review. No changes to generation, fit scoring, storage permissions or resume content.
- Record the shared form configuration convention in AGENTS.md when implemented.

## Verification
- Add focused tests for field selection by type, name-only validation, and preservation of values when switching types.
- Run the existing CV-import, grouping and location tests alongside the new tests.
- Check the signed-in Career page on desktop and mobile, edit a real entry without changing its facts, save, reload and confirm the details remain intact.
- Check CV proposal review uses the same type-specific fields.