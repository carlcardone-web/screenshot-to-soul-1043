import { describe, expect, it } from "vitest";
import { compareLogistics, fitInputsHash, validateFit } from "@/lib/fit";

describe("validateFit", () => {
  it("downgrades a match citing an unknown entry to not found", () => {
    const r = validateFit({ requirements: [{ requirement: "TikTok", kind: "must", status: "demonstrated", note: "x", source_entry_ids: ["fake"] }] }, ["a"]);
    expect(r.requirements[0]!.status).toBe("not_found");
    expect(r.requirements[0]!.source_entry_ids).toEqual([]);
  });
  it("keeps a match citing a real entry", () => {
    const r = validateFit({ requirements: [{ requirement: "SEO", kind: "nice", status: "transferable", note: "n", source_entry_ids: ["a"] }] }, ["a"]);
    expect(r.requirements[0]).toMatchObject({ status: "transferable", kind: "nice", source_entry_ids: ["a"] });
  });
  it("keeps motivation items without citations and strips fake ids", () => {
    const r = validateFit({ requirements: [{ requirement: "Curious", kind: "must", status: "motivation", note: "pitch", source_entry_ids: ["fake", "a"] }] }, ["a"]);
    expect(r.requirements[0]).toMatchObject({ status: "motivation", source_entry_ids: ["a"] });
  });
  it("drops angles without valid sources", () => {
    const r = validateFit({ angles: [{ text: "ok", source_entry_ids: ["a"] }, { text: "bad", source_entry_ids: [] }] }, ["a"]);
    expect(r.angles.map((a) => a.text)).toEqual(["ok"]);
  });
});

describe("compareLogistics", () => {
  const prefs = { work_style: "remote", preferred_locations: ["Stockholm"], salary_target: "45 000 SEK", notice_period: "3 months" };
  it("flags on-site vs remote as conflict", () => {
    const rows = compareLogistics({ work_style: "on-site", location: "Gothenburg", salary_range: null, posting_deadline: null }, prefs);
    expect(rows.find((r) => r.label === "Work style")!.result).toBe("conflict");
    expect(rows.find((r) => r.label === "Salary")!.result).toBe("not_stated");
  });
  it("flags salary below target as conflict", () => {
    const rows = compareLogistics({ work_style: null, location: "Stockholm", salary_range: "35 000 – 40 000 SEK", posting_deadline: null }, prefs);
    expect(rows.find((r) => r.label === "Salary")!.result).toBe("conflict");
    expect(rows.find((r) => r.label === "Location")!.result).toBe("match");
  });
  it("is not stated without preferences", () => {
    expect(compareLogistics({ work_style: "hybrid", location: "X", salary_range: "50k", posting_deadline: null }, null).every((r) => r.result === "not_stated")).toBe(true);
  });
});

it("hash changes with inputs", () => {
  expect(fitInputsHash({ a: 1 })).not.toBe(fitInputsHash({ a: 2 }));
});
