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

export const HEADER_FIELDS = ["name", "headline", "contact"] as const;
export type HeaderField = (typeof HEADER_FIELDS)[number];
export const ENTRY_FIELDS = ["title", "organisation", "period"] as const;
export type EntryField = (typeof ENTRY_FIELDS)[number];

/** Override one entry header field for this version only; empty or unchanged clears it. */
export function setFieldOverride(content: ResumeContent, entryId: string, field: EntryField, value: string, original: string): ResumeContent {
  const map = { ...(content.field_overrides ?? {}) };
  const v = value.trim();
  const k = `${entryId}.${field}`;
  if (v === original.trim()) delete map[k];
  else map[k] = v;
  return { ...content, field_overrides: map };
}

export function setHeaderOverride(content: ResumeContent, field: HeaderField, value: string, original: string): ResumeContent {
  const map = { ...(content.header_overrides ?? {}) };
  const v = value.trim();
  if (!v || v === original.trim()) delete map[field];
  else map[field] = v;
  return { ...content, header_overrides: map };
}

export function applyHeaderOverrides<T extends { name: string; headline?: string | null; contact?: string | null }>(header: T, content?: ResumeContent): T {
  const o = content?.header_overrides ?? {};
  return { ...header, name: o.name ?? header.name, headline: o.headline ?? header.headline, contact: o.contact ?? header.contact };
}

function cleanMap(raw: unknown, keyOk: (k: string) => boolean, allowEmpty: boolean): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([k, v]) => keyOk(k) && typeof v === "string" && (allowEmpty || v.trim())).map(([k, v]) => [k, (v as string).trim().slice(0, 160)]));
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
  const cited = new Set(citedIds(checked));
  const field_overrides = cleanMap(draft.field_overrides, (k) => { const [id, f] = k.split("."); return Boolean(id && cited.has(id) && (ENTRY_FIELDS as readonly string[]).includes(f ?? "")); }, true);
  const header_overrides = cleanMap(draft.header_overrides, (k) => (HEADER_FIELDS as readonly string[]).includes(k), false);
  return { ...parent, ...checked, heading_labels: labels, field_overrides, header_overrides, removed: [...(parent.removed ?? []), ...checked.removed] };
}
