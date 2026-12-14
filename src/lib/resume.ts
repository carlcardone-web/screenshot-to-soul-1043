// Shared resume types and the safeguard validator. Pure: no I/O, used on server and in tests.

export type ResumeBullet = { text: string; source_entry_ids: string[]; edited?: boolean; key?: string };
export type ResumeSection = { heading: string; bullets: ResumeBullet[] };
export type ResumeContent = {
  name?: string;
  headline?: string | undefined;
  summary?: ResumeBullet | null;
  sections: ResumeSection[];
  /** Display-only renames of derived section headings, keyed by the derived heading. */
  heading_labels?: Record<string, string>;
  /** Display-only per-version overrides of entry headers, keyed `${entryId}.title|organisation|period`. Sources stay unchanged. */
  field_overrides?: Record<string, string>;
  /** Display-only per-version overrides of the resume header. */
  header_overrides?: { name?: string; headline?: string; contact?: string };
  removed: { text: string; reason: string }[];
};

export const REMOVED_REASON = "removed: not supported by your career entries";

/**
 * Drops every bullet that has no source ids, or cites an id that is not one of the
 * user's career entries. Unknown ids are never silently stripped from an otherwise
 * valid bullet: a single fabricated reference removes the whole bullet.
 */
export function validateResume(
  raw: { summary?: ResumeBullet | null; sections?: ResumeSection[] },
  validEntryIds: Iterable<string>,
): Pick<ResumeContent, "summary" | "sections" | "removed"> {
  const valid = new Set(validEntryIds);
  const removed: { text: string; reason: string }[] = [];

  const check = (b: unknown): ResumeBullet | null => {
    if (!b || typeof b !== "object") return null;
    const bullet = b as Partial<ResumeBullet>;
    const text = typeof bullet.text === "string" ? bullet.text.trim() : "";
    if (!text) return null;
    const ids = Array.isArray(bullet.source_entry_ids)
      ? bullet.source_entry_ids.filter((x): x is string => typeof x === "string")
      : [];
    if (ids.length === 0 || ids.some((id) => !valid.has(id))) {
      removed.push({ text, reason: REMOVED_REASON });
      return null;
    }
    return { text, source_entry_ids: Array.from(new Set(ids)), ...(bullet.edited === true ? { edited: true } : {}) };
  };

  const summary = raw.summary ? check(raw.summary) : null;
  const sections = (raw.sections ?? [])
    .map((s) => ({
      heading: String(s?.heading ?? "").trim() || "Experience",
      bullets: (s?.bullets ?? []).map(check).filter((b): b is ResumeBullet => b !== null),
    }))
    .filter((s) => s.bullets.length > 0);

  return { summary, sections, removed };
}
