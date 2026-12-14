import type { Database } from "@/integrations/supabase/types";
import type { ResumeBullet, ResumeContent } from "@/lib/resume";
import type { CareerDraft } from "@/lib/career-fields";
import { placeBullets } from "@/lib/resume-sections";

export type ResumeTemplate = "classic" | "modern" | "contemporary" | "timeline" | "elegant" | "sidebar";
export type ResumeSource = Pick<Database["public"]["Tables"]["career_entries"]["Row"], "id" | "type" | "title" | "organisation" | "period_start" | "period_end"> & Partial<Pick<CareerDraft, "publication_authors" | "publication_venue" | "publication_date" | "publication_link">>;
export type ResumeGroup = { source?: ResumeSource | undefined; period: string; bullets: ResumeBullet[] };

export const RESUME_TEMPLATES = {
  classic: { label: "Classic professional", font: "Georgia", pdfFont: "times", bodySize: 10.5, sectionGap: 12 },
  modern: { label: "Modern minimal", font: "Arial", pdfFont: "helvetica", bodySize: 10.5, sectionGap: 18 },
  contemporary: { label: "Contemporary", font: "Arial", pdfFont: "helvetica", bodySize: 10.5, sectionGap: 14 },
  timeline: { label: "Timeline", font: "Arial", pdfFont: "helvetica", bodySize: 10, sectionGap: 14 },
  elegant: { label: "Elegant", font: "Arial", pdfFont: "helvetica", bodySize: 10.5, sectionGap: 16 },
  sidebar: { label: "Sidebar", font: "Arial", pdfFont: "helvetica", bodySize: 10, sectionGap: 14 },
} as const;

export function isResumeTemplate(value: unknown): value is ResumeTemplate {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(RESUME_TEMPLATES, value);
}

// Sidebar template: short reference sections move to the side column; experience stays in the main column.
const SIDE_HEADING = /skill|tool|language|certif|course|education|interest|passion|award|achievement|kompetens|utbildning|språk/i;
export function isSideSection(heading: string): boolean {
  return SIDE_HEADING.test(heading) && !/experience|erfarenhet|employment|work/i.test(heading);
}

export function resumeHeadline(jobTitle: string): string {
  return jobTitle.trim();
}

export function resumePeriod(source: ResumeSource): string {
  // Preserve user-provided dates; never infer a missing end date as Present.
  return [source.period_start, source.period_end].filter(Boolean).join(" – ");
}

function separateHeader(bullet: ResumeBullet, source: ResumeSource): ResumeBullet {
  let text = bullet.text.trim();
  const fields = [source.title, source.organisation, resumePeriod(source)].filter((field): field is string => Boolean(field));
  if (!text.toLowerCase().startsWith(source.title.toLowerCase())) return bullet;
  for (const field of fields) {
    if (!text.toLowerCase().startsWith(field.toLowerCase())) break;
    const remainder = text.slice(field.length);
    if (remainder && !/^[\s,;:|.()\-–—]/.test(remainder)) break;
    text = remainder.replace(/^[\s,;:|.()\-–—]+/, "").trim();
  }
  return { ...bullet, text };
}

export function buildResumeLayout(content: ResumeContent, entries: ResumeSource[]) {
  const o = content.field_overrides ?? {};
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const shown = (source: ResumeSource): ResumeSource => ({ ...source, title: o[`${source.id}.title`] ?? source.title, organisation: o[`${source.id}.organisation`] ?? source.organisation });
  return placeBullets(content.sections, entries).map((section) => {
    const groups: ResumeGroup[] = [];
    for (const bullet of section.bullets) {
      const sources = bullet.source_entry_ids.map((id) => byId.get(id)).filter((source): source is ResumeSource => Boolean(source));
      const structured = sources.filter((source) => ["role", "volunteer", "education", "certification"].includes(source.type));
      // Do not assign a multi-role bullet to one employer, or guess employers for achievements.
      const source = structured.length === 1 ? structured[0] : undefined;
      let group = groups.find((item) => item.source?.id === source?.id);
      if (!group) {
        group = { source: source && shown(source), period: source ? o[`${source.id}.period`] ?? resumePeriod(source) : "", bullets: [] };
        groups.push(group);
      }
      const publication = /publication|paper|publikation/i.test(section.heading) && sources.length === 1 && sources[0]?.type === "publication" ? sources[0] : undefined;
      // Publication metadata is source-derived prose, never an employer header.
      const missingCitation = publication ? [publication.title, publication.publication_authors, publication.publication_venue, publication.publication_date, publication.publication_link].filter((value): value is string => Boolean(value) && !bullet.text.includes(value ?? "")) : [];
      const body = source ? separateHeader(bullet, source) : publication && missingCitation.length ? { ...bullet, text: `${missingCitation.join(" · ")}. ${bullet.text}` } : bullet;
      if (body.text) group.bullets.push(body);
    }
    const label = content.heading_labels?.[section.heading]?.trim();
    return { heading: label || section.heading, base: section.heading, groups };
  });
}