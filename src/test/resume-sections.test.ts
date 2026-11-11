import { describe, expect, it } from "vitest";
import { placeBullets } from "@/lib/resume-sections";
import { buildResumeLayout } from "@/lib/resume-layout";
import { CAREER_FIELDS } from "@/lib/career-fields";
import { groupCareerEntries } from "@/lib/career-groups";

const entries = [
  { id: "r", type: "role" as const }, { id: "s", type: "skill" as const }, { id: "t", type: "tool" as const },
  { id: "a", type: "achievement" as const }, { id: "v", type: "volunteer" as const }, { id: "ap", type: "appearance" as const },
];
const b = (text: string, ...ids: string[]) => ({ text, source_entry_ids: ids });

describe("Resume section guardrails", () => {
  it("moves a role placed under Skills into Experience without dropping it", () => {
    const out = placeBullets([{ heading: "Skills", bullets: [b("Account Executive", "r"), b("MEDDPICC", "s")] }], entries);
    expect(out).toEqual([{ heading: "Experience", bullets: [b("Account Executive", "r")] }, { heading: "Skills", bullets: [b("MEDDPICC", "s")] }]);
  });
  it("assigns mixed citations to the most structured type", () => {
    expect(placeBullets([{ heading: "Skills", bullets: [b("Used MEDDPICC at work", "s", "r")] }], entries)[0]?.heading).toBe("Experience");
    expect(placeBullets([{ heading: "Skills", bullets: [b("Award", "a", "s")] }], entries)[0]?.heading).toBe("Achievements");
  });
  it("uses a fixed section order with tools under Skills", () => {
    const out = placeBullets([{ heading: "X", bullets: [b("tool", "t"), b("talk", "ap"), b("vol", "v"), b("role", "r")] }], entries);
    expect(out.map((s) => s.heading)).toEqual(["Experience", "Volunteering", "Appearances", "Skills"]);
  });
  it("volunteer work gets a structured header and new types have forms and groups", () => {
    const v = { id: "v", type: "volunteer" as const, title: "Mentor", organisation: "Red Cross", period_start: "2020", period_end: "2022" };
    const layout = buildResumeLayout({ sections: [{ heading: "Skills", bullets: [b("Mentored youth", "v")] }], removed: [] }, [v]);
    expect(layout[0]?.heading).toBe("Volunteering");
    expect(layout[0]?.groups[0]?.source?.organisation).toBe("Red Cross");
    expect(CAREER_FIELDS.appearance.map((f) => f.key)).toContain("appearance_role");
    expect(groupCareerEntries([{ type: "appearance" as const }, { type: "volunteer" as const }]).map((g) => g.label)).toEqual(["Appearances", "Voluntary work"]);
  });
});
