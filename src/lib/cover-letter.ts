// Standard cover letter structure and its safeguard. Pure: used on server and in tests.
import { REMOVED_REASON } from "@/lib/resume";

export type LetterParagraph = { text: string; source_entry_ids: string[] };
export type CoverLetterContent = {
  greeting: string;
  opening: string;
  body: LetterParagraph[];
  motivation: string;
  closing: string;
  signoff: string;
  removed: { text: string; reason: string }[];
};

/** Greeting uses a named job contact when one exists; never invents a recipient. */
export function letterGreeting(contactName?: string | null): string {
  const name = contactName?.trim();
  return name ? `Dear ${name},` : "Dear Hiring Manager,";
}

/**
 * Body paragraphs carry the evidence about the applicant, so each must cite only
 * selected career entries; one unknown or missing citation drops the paragraph.
 */
export function validateCoverLetter(
  raw: { opening?: string; body?: LetterParagraph[]; motivation?: string; closing?: string },
  validEntryIds: Iterable<string>,
  greeting: string,
  name: string,
): CoverLetterContent {
  const valid = new Set(validEntryIds);
  const removed: CoverLetterContent["removed"] = [];
  const body: LetterParagraph[] = [];
  for (const p of raw.body ?? []) {
    const text = typeof p?.text === "string" ? p.text.trim() : "";
    if (!text) continue;
    const ids = Array.isArray(p.source_entry_ids) ? p.source_entry_ids.filter((x): x is string => typeof x === "string") : [];
    if (!ids.length || ids.some((id) => !valid.has(id))) removed.push({ text, reason: REMOVED_REASON });
    else body.push({ text, source_entry_ids: [...new Set(ids)] });
  }
  return {
    greeting,
    opening: (raw.opening ?? "").trim(),
    body,
    motivation: (raw.motivation ?? "").trim(),
    closing: (raw.closing ?? "").trim(),
    signoff: ["Kind regards,", name].filter(Boolean).join("\n"),
    removed,
  };
}

export function coverLetterText(c: CoverLetterContent): string {
  return [c.greeting, c.opening, ...c.body.map((p) => p.text), c.motivation, c.closing, c.signoff].filter(Boolean).join("\n\n");
}
