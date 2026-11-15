import { describe, it, expect } from "vitest";
import {
  groundedProposals,
  streamedReply,
  consultationEntrySchema,
  type ConsultationMessage,
} from "@/lib/consultation";

const entry = {
  type: "tool" as const,
  title: "HubSpot",
  organisation: null,
  city: null,
  country: null,
  period_start: null,
  period_end: null,
  description: "Used HubSpot for sales outreach",
  metric: null,
  tags: [],
  publication_authors: null,
  publication_venue: null,
  publication_date: null,
  publication_link: null,
  appearance_role: null,
  appearance_link: null,
};
describe("Consultation safeguards", () => {
  it("only proposes facts supported by an applicant's own words, not an assistant claim", () => {
    const messages: ConsultationMessage[] = [
      {
        id: "1",
        role: "user",
        parts: [{ type: "text", text: "I used HubSpot for sales outreach." }],
      },
      { id: "2", role: "assistant", parts: [{ type: "text", text: "You won a Nobel Prize." }] },
    ];
    const proposals = groundedProposals(
      [
        { entry, evidence: "I used HubSpot for sales outreach." },
        { entry: { ...entry, title: "Nobel Prize" }, evidence: "You won a Nobel Prize." },
      ],
      messages,
    );
    expect(proposals.map((p) => p.entry.title)).toEqual(["HubSpot"]);
  });
  it("supports all seven entry types without requiring unknown dates or employers", () => {
    for (const type of [
      "role",
      "achievement",
      "education",
      "skill",
      "tool",
      "certification",
      "publication",
      "appearance",
      "volunteer",
    ]) {
      expect(consultationEntrySchema.safeParse({ ...entry, type }).success).toBe(true);
    }
  });
  it("decodes incremental assistant markdown without exposing proposal JSON", () => {
    expect(streamedReply('{"reply":"What changed?\\n**Results**\\u0021","proposals":[]}')).toBe(
      "What changed?\n**Results**!",
    );
    expect(streamedReply('{"reply":"Tell me about \\')).toBe("Tell me about ");
  });
  it("edits only the applicant's own existing entries and keeps fields the edit leaves blank", () => {
    const messages: ConsultationMessage[] = [
      { id: "1", role: "user", parts: [{ type: "text", text: "It was actually 2019." }] },
    ];
    const existing = [{ ...entry, id: "mine", organisation: "Acme" }];
    const edit = { entry: { ...entry, description: null, period_start: "2019" }, evidence: "It was actually 2019." };
    const out = groundedProposals(
      [{ ...edit, target_entry_id: "mine" }, { ...edit, target_entry_id: "someone-else" }],
      messages,
      existing,
    );
    expect(out).toHaveLength(1);
    expect(out[0]!.target_entry_id).toBe("mine");
    expect(out[0]!.entry.period_start).toBe("2019");
    expect(out[0]!.entry.organisation).toBe("Acme");
    expect(out[0]!.entry.description).toBe("Used HubSpot for sales outreach");
  });
});
