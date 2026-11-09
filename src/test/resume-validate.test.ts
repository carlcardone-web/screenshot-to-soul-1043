import { describe, expect, it } from "vitest";
import { REMOVED_REASON, validateResume } from "@/lib/resume";

const ids = ["e1", "e2"];

describe("resume safeguard", () => {
  it("keeps bullets whose sources all exist", () => {
    const r = validateResume(
      { sections: [{ heading: "Experience", bullets: [{ text: "Led team", source_entry_ids: ["e1", "e2"] }] }] },
      ids,
    );
    expect(r.sections[0]?.bullets).toHaveLength(1);
    expect(r.removed).toHaveLength(0);
  });

  it("drops a bullet with no source ids", () => {
    const r = validateResume(
      { sections: [{ heading: "Experience", bullets: [{ text: "Invented", source_entry_ids: [] }] }] },
      ids,
    );
    expect(r.sections).toHaveLength(0);
    expect(r.removed).toEqual([{ text: "Invented", reason: REMOVED_REASON }]);
  });

  it("drops a bullet citing an id that does not exist, even alongside a valid one", () => {
    const r = validateResume(
      { sections: [{ heading: "Experience", bullets: [{ text: "Mixed", source_entry_ids: ["e1", "ghost"] }] }] },
      ids,
    );
    expect(r.sections).toHaveLength(0);
    expect(r.removed[0]?.reason).toBe("removed: not supported by your career entries");
  });

  it("drops an unsupported summary", () => {
    const r = validateResume({ summary: { text: "10 years at Google", source_entry_ids: ["x"] }, sections: [] }, ids);
    expect(r.summary).toBeNull();
    expect(r.removed).toHaveLength(1);
  });
});
