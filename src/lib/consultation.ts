import { z } from "zod";
import { CAREER_TYPES } from "@/lib/career-groups";
import { separateCareerLocation } from "@/lib/career-location";

const nullable = z.string().max(12000).nullable();
export const consultationEntrySchema = z.object({
  type: z.enum([
    "role",
    "achievement",
    "education",
    "skill",
    "tool",
    "certification",
    "publication",
    "appearance",
    "volunteer",
  ]),
  title: z.string().trim().min(1).max(1000),
  organisation: nullable,
  city: nullable,
  country: nullable,
  period_start: nullable,
  period_end: nullable,
  description: nullable,
  metric: nullable,
  tags: z.array(z.string().max(200)),
  publication_authors: nullable,
  publication_venue: nullable,
  publication_date: nullable,
  publication_link: nullable,
  appearance_role: nullable.default(null),
  appearance_link: nullable.default(null),
});
export const consultationMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.object({ type: z.literal("text"), text: z.string() })),
});
export type ConsultationMessage = z.infer<typeof consultationMessageSchema>;
export const consultationProposalSchema = z.object({
  id: z.string(),
  entry: consultationEntrySchema,
  evidence: z.string().min(1),
  /** When set, approving updates this existing career entry instead of adding one. */
  target_entry_id: z.string().nullable().default(null),
});
export type ConsultationProposal = z.infer<typeof consultationProposalSchema>;
export const consultationOutputSchema = z.object({
  reply: z.string().min(1),
  proposals: z.array(consultationProposalSchema.omit({ id: true })),
});
export const messageText = (m: ConsultationMessage) => m.parts.map((p) => p.text).join("");
export const openingMessage: ConsultationMessage = {
  id: "welcome",
  role: "assistant",
  parts: [
    {
      type: "text",
      text: "Let’s start with a piece of work you’re proud of. Which role or project was it, and what did you personally contribute?",
    },
  ],
};

/** Only proposals with a verbatim applicant quote enter the approval tray. */
export function groundedProposals(
  raw: z.input<typeof consultationOutputSchema>["proposals"],
  messages: ConsultationMessage[],
  existing: (z.input<typeof consultationEntrySchema> & { id: string })[] = [],
): ConsultationProposal[] {
  const quotes = messages.filter((m) => m.role === "user").map(messageText);
  return raw
    .filter((p) => quotes.some((text) => text.includes(p.evidence)))
    .flatMap((p): ConsultationProposal[] => {
      const targetId = p.target_entry_id ?? null;
      const entry = consultationEntrySchema.parse(p.entry);
      if (!targetId) return [{ ...p, id: crypto.randomUUID(), target_entry_id: null, entry: separateCareerLocation(entry) }];
      const current = existing.find((e) => e.id === targetId);
      if (!current) return []; // unknown or foreign entry ids are never edited
      const base = consultationEntrySchema.parse(current);
      const merged = { ...base } as Record<string, unknown>;
      for (const [k, v] of Object.entries(entry)) if (v !== null && !(Array.isArray(v) && !v.length)) merged[k] = v;
      return [{ ...p, id: crypto.randomUUID(), target_entry_id: targetId, entry: separateCareerLocation(merged as typeof entry) }];
    });
}

/** Render the first JSON string while it streams, without exposing the JSON. */
export function streamedReply(json: string): string {
  const match = /"reply"\s*:\s*"/.exec(json);
  if (!match) return "";
  let value = "";
  const rest = json.slice(match.index + match[0].length);
  for (let i = 0; i < rest.length; i++) {
    const c = rest[i];
    if (c === '"') break;
    if (c !== "\\") {
      value += c;
      continue;
    }
    const next = rest[++i];
    if (!next) break;
    if (next === "u") {
      const hex = rest.slice(i + 1, i + 5);
      if (!/^[\da-f]{4}$/i.test(hex)) break;
      value += String.fromCharCode(parseInt(hex, 16));
      i += 4;
    } else value += { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" }[next] ?? next;
  }
  return value;
}

const nstr = { type: ["string", "null"] };
export const CONSULTATION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "proposals"],
  properties: {
    reply: { type: "string" },
    proposals: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["entry", "evidence", "target_entry_id"],
        properties: {
          evidence: { type: "string" },
          target_entry_id: nstr,
          entry: {
            type: "object",
            additionalProperties: false,
            required: Object.keys(consultationEntrySchema.shape),
            properties: {
              type: { type: "string", enum: CAREER_TYPES },
              title: { type: "string" },
              organisation: nstr,
              city: nstr,
              country: nstr,
              period_start: nstr,
              period_end: nstr,
              description: nstr,
              metric: nstr,
              tags: { type: "array", items: { type: "string" } },
              publication_authors: nstr,
              publication_venue: nstr,
              publication_date: nstr,
              publication_link: nstr,
              appearance_role: nstr,
              appearance_link: nstr,
            },
          },
        },
      },
    },
  },
};
