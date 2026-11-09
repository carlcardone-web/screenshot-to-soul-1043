import type { ResumeBullet, ResumeContent } from "@/lib/resume";

export function selectResumeEntries<T extends { id: string }>(entries: T[], selectedIds?: string[]): T[] {
  if (selectedIds === undefined) return entries;
  const selected = new Set(selectedIds);
  return entries.filter((entry) => selected.has(entry.id));
}

export function filterResumeForEntries(content: ResumeContent, selectedIds: string[]): ResumeContent {
  const selected = new Set(selectedIds);
  const included = (bullet: ResumeBullet) => bullet.source_entry_ids.length > 0 && bullet.source_entry_ids.every((id) => selected.has(id));
  return {
    ...content,
    summary: content.summary && included(content.summary) ? content.summary : null,
    sections: content.sections.map((section) => ({ ...section, bullets: section.bullets.filter(included) })).filter((section) => section.bullets.length > 0),
  };
}