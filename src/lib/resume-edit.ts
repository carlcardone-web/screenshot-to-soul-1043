// Pure CV-draft edits: wording and section labels change, cited sources never do.
import { validateResume, type ResumeBullet, type ResumeContent } from "@/lib/resume";

/** Stable per-version keys so a line in the preview maps back to the saved content. */
export function keyBullets(content: ResumeContent): ResumeContent {
  return {
    ...content,
    summary: content.summary ? { ...content.summary, key: "summary" } : null,
    sections: content.sections.map((s, i) => ({ ...s, bullets: s.bullets.map((b, j) => ({ ...b, key: `s${i}b${j}` })) })),
  };
}

export function stripKeys(content: ResumeContent): ResumeContent {
  const strip = ({ key: _k, ...b }: ResumeBullet): ResumeBullet => b;
  return { ...content, summary: content.summary ? strip(content.summary) : null, sections: content.sections.map((s) => ({ ...s, bullets: s.bullets.map(strip) })) };
}

/** Rewrite one line's text; empty text removes it. Sources are copied from the original line. */
export function applyBulletEdit(content: ResumeContent, key: string, text: string): ResumeContent {
  const t = text.trim();
  const edit = (b: ResumeBullet): ResumeBullet | null => (t ? { ...b, text: t, source_entry_ids: b.source_entry_ids, edited: true } : null);
  if (key === "summary") return { ...content, summary: content.summary ? edit(content.summary) : null };
  return {
    ...content,
    sections: content.sections
      .map((s) => ({ ...s, bullets: s.bullets.flatMap((b) => (b.key === key ? (edit(b) ? [edit(b)!] : []) : [b])) }))
      .filter((s) => s.bullets.length > 0),
  };
}

export function setHeadingLabel(content: ResumeContent, heading: string, label: string): ResumeContent {
  const labels = { ...(content.heading_labels ?? {}) };
  const l = label.trim();
  if (!l || l === heading) delete labels[heading];
  else labels[heading] = l;
  return { ...content, heading_labels: labels };
}

export function citedIds(content: ResumeContent): string[] {
  return [...new Set([...(content.summary?.source_entry_ids ?? []), ...content.sections.flatMap((s) => s.bullets.flatMap((b) => b.source_entry_ids))])];
}

/** Server check for a draft: lines may only cite entries the parent version cited and the user still owns. */
export function validateDraft(draft: ResumeContent, parent: ResumeContent, ownedIds: Iterable<string>): ResumeContent {
  const owned = new Set(ownedIds);
  const allowed = citedIds(parent).filter((id) => owned.has(id));
  const checked = validateResume(stripKeys(draft), allowed);
  const labels = Object.fromEntries(Object.entries(draft.heading_labels ?? {}).filter(([k, v]) => typeof k === "string" && typeof v === "string" && v.trim()).map(([k, v]) => [k, v.trim().slice(0, 80)]));
  return { ...parent, ...checked, heading_labels: labels, removed: [...(parent.removed ?? []), ...checked.removed] };
}
