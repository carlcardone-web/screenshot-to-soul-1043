import { describe, expect, it } from "vitest";
import { buildResumeLayout, resumeHeadline, resumePeriod, type ResumeSource } from "@/lib/resume-layout";
import type { ResumeContent } from "@/lib/resume";

const role: ResumeSource = { id: "role-1", type: "role", title: "Designer", organisation: "Acme", period_start: "2021", period_end: "2024" };
const resume = (bullets: ResumeContent["sections"][number]["bullets"]): ResumeContent => ({ sections: [{ heading: "Experience", bullets }], removed: [] });

describe("Structured resume layout", () => {
  it("uses the exact target job title rather than a candidate's current role", () => {
    expect(resumeHeadline("  Sales Representative  ")).toBe("Sales Representative");
    expect(resumeHeadline("Research Technician II")).toBe("Research Technician II");
  });
  it("separates exact sourced title, company and dates and clusters bullets for the same role", () => {
    const layout = buildResumeLayout(resume([
      { text: "Designer, Acme, 2021 – 2024: Led research", source_entry_ids: [role.id] },
      { text: "Improved onboarding", source_entry_ids: [role.id] },
    ]), [role]);
    expect(layout[0]?.groups).toEqual([{ source: role, period: "2021 – 2024", bullets: [
      { text: "Led research", source_entry_ids: [role.id] },
      { text: "Improved onboarding", source_entry_ids: [role.id] },
    ] }]);
  });
  it("never invents an end date or employer for unrelated achievements", () => {
    expect(resumePeriod({ ...role, period_end: null })).toBe("2021");
    const achievement: ResumeSource = { ...role, id: "a1", type: "achievement", organisation: null };
    const bullet = { text: "Won an award", source_entry_ids: [achievement.id] };
    expect(buildResumeLayout(resume([bullet]), [role, achievement])[0]?.groups[0]).toEqual({ period: "", bullets: [bullet] });
  });
  it("keeps ambiguous multi-role text intact rather than choosing a company", () => {
    const other = { ...role, id: "role-2", organisation: "Other" };
    const bullet = { text: "Designer across two teams", source_entry_ids: [role.id, other.id] };
    expect(buildResumeLayout(resume([bullet]), [role, other])[0]?.groups[0]?.source).toBeUndefined();
    expect(buildResumeLayout(resume([bullet]), [role, other])[0]?.groups[0]?.bullets).toEqual([bullet]);
  });
});