import type { Database } from "@/integrations/supabase/types";

export type CareerType = Database["public"]["Enums"]["career_entry_type"];
export type CareerDraft = Pick<Database["public"]["Tables"]["career_entries"]["Row"], "type" | "title" | "organisation" | "city" | "country" | "period_start" | "period_end" | "description" | "metric" | "tags"> & Partial<Pick<Database["public"]["Tables"]["career_entries"]["Row"], "publication_authors" | "publication_venue" | "publication_date" | "publication_link" | "appearance_role" | "appearance_link">>;
export type CareerField = Exclude<keyof CareerDraft, "type" | "tags">;
type Field = { key: CareerField; label: string; placeholder?: string | undefined; multiline?: boolean };
const field = (key: CareerField, label: string, placeholder?: string, multiline = false): Field => ({ key, label, placeholder, multiline });
const location = [field("city", "City"), field("country", "Country")];

export const CAREER_FIELDS: Record<CareerType, Field[]> = {
  role: [field("title", "Job title", "Account Executive"), field("organisation", "Company"), field("period_start", "Start date", "Oct 2025"), field("period_end", "End date", "Present"), field("description", "Responsibilities and accomplishments", "What you did, who you worked with and what changed.", true), ...location, field("metric", "Measurable results", "118% of full quota (Q1 2026)")],
  achievement: [field("title", "Achievement name"), field("description", "Contribution and outcome", "What you did and the outcome you achieved.", true), field("organisation", "Company or context"), field("period_start", "Date or period", "Q4 2025"), field("period_end", "End date, if applicable"), field("metric", "Measurable result"), ...location],
  education: [field("title", "Degree or programme", "MSc Innovation — Business, Design & Engineering"), field("organisation", "Institution"), field("period_start", "Start date"), field("period_end", "End date"), field("description", "Study details", "Specialisation, thesis, projects or grade.", true), ...location],
  skill: [field("title", "Skill name", "MEDDPICC"), field("description", "Evidence of use", "How you applied this skill in practice.", true)],
  tool: [field("title", "Tool name", "Salesforce"), field("description", "Use and context", "What you used this tool for.", true)],
  certification: [field("title", "Certification name"), field("organisation", "Issuing organisation"), field("period_start", "Issue date"), field("period_end", "Expiry date"), field("description", "Credential details", "Credential ID, verification link or relevant details.", true)],
  publication: [field("title", "Paper title"), field("publication_authors", "Authors", "Names in the published order"), field("publication_venue", "Journal or conference"), field("publication_date", "Publication date"), field("description", "Your contribution", "Your specific contribution to this paper.", true), field("publication_link", "DOI or publication link", "10.… or https://…")],
  appearance: [field("title", "Talk, episode or appearance title"), field("organisation", "Event or outlet"), field("period_start", "Date"), field("appearance_role", "Your role", "Speaker, panellist, guest, interviewee"), field("description", "Description", "Topic, audience and what you shared.", true), field("appearance_link", "Link", "https://…"), ...location],
  volunteer: [field("title", "Role", "Mentor"), field("organisation", "Organisation"), field("period_start", "Start date"), field("period_end", "End date"), field("description", "Responsibilities and impact", "What you did and what changed.", true), field("metric", "Measurable results"), ...location],
};

const allFields: Field[] = [field("organisation", "Organisation"), ...location, field("period_start", "From"), field("period_end", "To"), field("metric", "Result"), ...CAREER_FIELDS.publication.filter((f) => f.key.startsWith("publication_")), field("appearance_role", "Appearance role"), field("appearance_link", "Appearance link")];

export function additionalCareerFields(entry: CareerDraft): Field[] {
  const visible = new Set(CAREER_FIELDS[entry.type].map((f) => f.key));
  return allFields.filter((f) => !visible.has(f.key) && Boolean(entry[f.key]?.trim()));
}

export function changeCareerType<T extends CareerDraft>(entry: T, type: CareerType): T {
  return { ...entry, type };
}

export function careerEntryError(entry: CareerDraft): string | null {
  return entry.title.trim() ? null : `Enter a ${CAREER_FIELDS[entry.type][0]?.label.toLowerCase() ?? "name"}.`;
}

/** Preserve explicit publication metadata in every evidence payload. */
export function careerEvidence(entry: CareerDraft & { id: string }) {
  return { id: entry.id, type: entry.type, title: entry.title, organisation: entry.organisation, period: [entry.period_start, entry.period_end].filter(Boolean).join(" – ") || null, description: entry.description, metric: entry.metric, tags: entry.tags, publication_authors: entry.publication_authors ?? null, publication_venue: entry.publication_venue ?? null, publication_date: entry.publication_date ?? null, publication_link: entry.publication_link ?? null, appearance_role: entry.appearance_role ?? null, appearance_link: entry.appearance_link ?? null };
}

export function publicationCitation(entry: Pick<CareerDraft, "title" | "publication_authors" | "publication_venue" | "publication_date" | "publication_link">): string {
  return [entry.title, entry.publication_authors, entry.publication_venue, entry.publication_date, entry.publication_link].filter(Boolean).join(" · ");
}