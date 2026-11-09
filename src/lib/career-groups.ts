import type { Database } from "@/integrations/supabase/types";

type EntryType = Database["public"]["Enums"]["career_entry_type"];

export const CAREER_TYPES: EntryType[] = ["role", "achievement", "education", "skill", "tool", "certification", "publication"];

export const CAREER_TYPE_LABELS: Record<EntryType, string> = {
  role: "Roles",
  achievement: "Achievements",
  education: "Education",
  skill: "Skills",
  tool: "Tools",
  certification: "Certifications",
  publication: "Publications",
};

export function groupCareerEntries<T extends { type: EntryType }>(entries: T[]) {
  return CAREER_TYPES.map((type) => ({
    type,
    label: CAREER_TYPE_LABELS[type],
    entries: entries.filter((entry) => entry.type === type),
  })).filter((group) => group.entries.length > 0);
}

export function sortCareerEntries<T extends { type: EntryType }>(entries: T[]): T[] {
  return groupCareerEntries(entries).flatMap((group) => group.entries);
}