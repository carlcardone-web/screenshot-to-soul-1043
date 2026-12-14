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

import { setFieldOverride, setHeaderOverride, applyHeaderOverrides, validateDraft as vd } from "@/lib/resume-edit";
import { buildResumeLayout } from "@/lib/resume-layout";
describe("inline field overrides", () => {
  const entry = { id: "r1", type: "role" as const, title: "Account Executive", organisation: "Mentimeter", period_start: "2021", period_end: "2023" };
  const base = { sections: [{ heading: "Experience", bullets: [{ text: "Closed deals", source_entry_ids: ["r1"] }] }], removed: [] };
  it("overrides role/company/dates only in the version, not the source", () => {
    const next = setFieldOverride(setFieldOverride(base, "r1", "title", "Senior AE", "Account Executive"), "r1", "period", "2021 – now", "2021 – 2023");
    const g = buildResumeLayout(next, [entry])[0]!.groups[0]!;
    expect(g.source?.title).toBe("Senior AE");
    expect(g.period).toBe("2021 – now");
    expect(entry.title).toBe("Account Executive");
  });
  it("resetting to the original clears the override", () => {
    const next = setFieldOverride(setFieldOverride(base, "r1", "title", "X", "Account Executive"), "r1", "title", "Account Executive", "Account Executive");
    expect(next.field_overrides).toEqual({});
  });
  it("drops overrides for entries the draft does not cite", () => {
    const draft = { ...base, field_overrides: { "r1.title": "A", "other.title": "B", "r1.bogus": "C" }, header_overrides: { headline: "Growth lead", evil: "x" } as never };
    const out = vd(draft, base, ["r1"]);
    expect(out.field_overrides).toEqual({ "r1.title": "A" });
    expect(out.header_overrides).toEqual({ headline: "Growth lead" });
  });
  it("header overrides replace the displayed header", () => {
    const c = setHeaderOverride(base, "headline", "Growth lead", "GTM Associate");
    expect(applyHeaderOverrides({ name: "Carl", headline: "GTM Associate", contact: null }, c).headline).toBe("Growth lead");
  });
});
