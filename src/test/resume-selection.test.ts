import { describe, expect, it } from "vitest";
import { filterResumeForEntries, selectResumeEntries } from "@/lib/resume-selection";
import { validateResume, type ResumeContent } from "@/lib/resume";

describe("Job-specific entry selection", () => {
  const entries = [{ id: "role" }, { id: "skill" }];
  it("only supplies selected owned entries to generation, never unknown IDs", () => {
    expect(selectResumeEntries(entries, ["skill", "someone-else"])).toEqual([{ id: "skill" }]);
    expect(selectResumeEntries(entries, [])).toEqual([]);
    expect(selectResumeEntries(entries)).toEqual(entries);
  });
  it("hides a whole line and summary if any cited entry is excluded without modifying the saved resume", () => {
    const content: ResumeContent = { summary: { text: "Summary", source_entry_ids: ["role", "skill"] }, sections: [{ heading: "Experience", bullets: [
      { text: "Role only", source_entry_ids: ["role"] },
      { text: "Combined", source_entry_ids: ["role", "skill"] },
      { text: "Skill only", source_entry_ids: ["skill"] },
    ] }], removed: [] };
    const filtered = filterResumeForEntries(content, ["skill"]);
    expect(filtered.summary).toBeNull();
    expect(filtered.sections[0]?.bullets.map((bullet) => bullet.text)).toEqual(["Skill only"]);
    expect(content.sections[0]?.bullets).toHaveLength(3);
    expect(filterResumeForEntries(content, []).sections).toEqual([]);
  });
  it("rejects generated citations to excluded entries with the server safeguard", () => {
    const selected = selectResumeEntries(entries, ["skill"]);
    const validated = validateResume({ sections: [{ heading: "Experience", bullets: [{ text: "Excluded role", source_entry_ids: ["role"] }] }] }, selected.map((entry) => entry.id));
    expect(validated.sections).toEqual([]);
    expect(validated.removed).toHaveLength(1);
  });
});