import { describe, expect, it } from "vitest";
import { applyBulletEdit, keyBullets, setHeadingLabel, validateDraft } from "@/lib/resume-edit";
import type { ResumeContent } from "@/lib/resume";

const parent: ResumeContent = {
  summary: { text: "Seller.", source_entry_ids: ["a"] },
  sections: [{ heading: "Experience", bullets: [{ text: "Closed deals", source_entry_ids: ["a"] }, { text: "Ran events", source_entry_ids: ["b"] }] }],
  removed: [],
};

describe("resume drafts", () => {
  it("rewords a line but keeps its original sources", () => {
    const next = applyBulletEdit(keyBullets(parent), "s0b0", "Closed 40 enterprise deals");
    expect(next.sections[0]!.bullets[0]).toMatchObject({ text: "Closed 40 enterprise deals", source_entry_ids: ["a"], edited: true });
  });
  it("removes a line when its text is emptied", () => {
    const next = applyBulletEdit(keyBullets(parent), "s0b1", "  ");
    expect(next.sections[0]!.bullets.map((b) => b.text)).toEqual(["Closed deals"]);
  });
  it("drops lines that cite entries the parent version did not cite", () => {
    const draft = { ...parent, sections: [{ heading: "Experience", bullets: [{ text: "Invented", source_entry_ids: ["z"] }] }] };
    const out = validateDraft(draft, parent, ["a", "b", "z"]);
    expect(out.sections).toEqual([]);
    expect(out.removed).toHaveLength(1);
  });
  it("renames a section label only for display", () => {
    expect(setHeadingLabel(parent, "Experience", "Sales experience").heading_labels).toEqual({ Experience: "Sales experience" });
    expect(setHeadingLabel(parent, "Experience", "").heading_labels).toEqual({});
  });
});
