import { describe, expect, it } from "vitest";
import { groupCareerEntries, sortCareerEntries } from "@/lib/career-groups";

describe("Career entry grouping", () => {
  it("clusters mixed imported entries under their relevant types without losing entries", () => {
    const entries = [
      { type: "skill" as const, title: "Research" },
      { type: "role" as const, title: "Designer" },
      { type: "tool" as const, title: "Figma" },
      { type: "skill" as const, title: "Prototyping" },
      { type: "education" as const, title: "BA" },
      { type: "achievement" as const, title: "Award" },
      { type: "certification" as const, title: "Certificate" },
    ];
    const groups = groupCareerEntries(entries);
    expect(groups.map((group) => group.type)).toEqual(["role", "achievement", "education", "skill", "tool", "certification"]);
    expect(groups.find((group) => group.type === "skill")?.entries).toEqual([entries[0], entries[3]]);
    expect(sortCareerEntries(entries)).toEqual([entries[1], entries[5], entries[4], entries[0], entries[3], entries[2], entries[6]]);
  });

  it("moves a reclassified entry into its new type and omits empty groups", () => {
    const entry = { type: "tool" as const, title: "Figma" };
    expect(groupCareerEntries([entry]).map((group) => group.type)).toEqual(["tool"]);
    expect(groupCareerEntries([{ ...entry, type: "skill" }]).map((group) => group.type)).toEqual(["skill"]);
    expect(groupCareerEntries([])).toEqual([]);
  });
});