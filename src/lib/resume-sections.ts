// Resume section placement is decided by the cited entries' types, never by AI-written headings. Pure.
import type { Database } from "@/integrations/supabase/types";
import type { ResumeBullet, ResumeSection } from "@/lib/resume";

type EntryType = Database["public"]["Enums"]["career_entry_type"];

export const SECTION_BY_TYPE: Record<EntryType, string> = {
  role: "Experience",
  volunteer: "Volunteering",
  education: "Education",
  certification: "Certifications",
  publication: "Publications",
  appearance: "Appearances",
  achievement: "Achievements",
  skill: "Skills",
  tool: "Skills",
};

/** Most structured type wins when a bullet cites several types. */
export const TYPE_PRECEDENCE: EntryType[] = ["role", "volunteer", "education", "certification", "publication", "appearance", "achievement", "skill", "tool"];
export const SECTION_ORDER = ["Experience", "Volunteering", "Education", "Achievements", "Certifications", "Publications", "Appearances", "Skills"];

export function sectionForTypes(types: EntryType[]): string | null {
  const type = TYPE_PRECEDENCE.find((t) => types.includes(t));
  return type ? SECTION_BY_TYPE[type] : null;
}

/** Re-home every bullet into the fixed section of its cited entries, keeping AI order within a section. */
export function placeBullets(sections: ResumeSection[], entries: { id: string; type: EntryType }[]): ResumeSection[] {
  const typeById = new Map(entries.map((e) => [e.id, e.type]));
  const buckets = new Map<string, ResumeBullet[]>();
  for (const section of sections) for (const bullet of section.bullets) {
    const types = bullet.source_entry_ids.map((id) => typeById.get(id)).filter((t): t is EntryType => Boolean(t));
    const heading = sectionForTypes(types) ?? section.heading;
    buckets.set(heading, [...(buckets.get(heading) ?? []), bullet]);
  }
  const rank = (h: string) => { const i = SECTION_ORDER.indexOf(h); return i === -1 ? SECTION_ORDER.length : i; };
  return [...buckets.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([heading, bullets]) => ({ heading, bullets }));
}
