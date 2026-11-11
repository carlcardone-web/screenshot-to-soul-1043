import { describe, expect, it } from "vitest";
import { coverLetterText, letterGreeting, validateCoverLetter } from "@/lib/cover-letter";

describe("Cover letter safeguard", () => {
  it("drops body paragraphs without valid career-entry citations", () => {
    const c = validateCoverLetter({ opening: "I am applying.", body: [{ text: "Hit 118% quota.", source_entry_ids: ["e1"] }, { text: "Won a Nobel Prize.", source_entry_ids: [] }, { text: "Led 50 people.", source_entry_ids: ["e1", "ghost"] }], motivation: "M", closing: "C" }, ["e1"], letterGreeting(null), "Carl");
    expect(c.body.map((p) => p.text)).toEqual(["Hit 118% quota."]);
    expect(c.removed).toHaveLength(2);
  });
  it("follows the standard order and greets a named contact or the hiring manager", () => {
    expect(letterGreeting("  Anna Svensson ")).toBe("Dear Anna Svensson,");
    expect(letterGreeting("")).toBe("Dear Hiring Manager,");
    const c = validateCoverLetter({ opening: "O", body: [{ text: "B", source_entry_ids: ["e1"] }], motivation: "M", closing: "C" }, ["e1"], "Dear Hiring Manager,", "Carl");
    expect(coverLetterText(c)).toBe("Dear Hiring Manager,\n\nO\n\nB\n\nM\n\nC\n\nKind regards,\nCarl");
  });
});
