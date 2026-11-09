import { describe, expect, it } from "vitest";
import { additionalCareerFields, CAREER_FIELDS, careerEntryError, careerEvidence, changeCareerType, type CareerDraft } from "@/lib/career-fields";
import { groupCareerEntries } from "@/lib/career-groups";
import { buildResumeLayout } from "@/lib/resume-layout";

const blank: CareerDraft = { type: "role", title: "", organisation: null, city: null, country: null, period_start: null, period_end: null, description: null, metric: null, tags: [] };
const keys = (type: CareerDraft["type"]) => CAREER_FIELDS[type].map((f) => f.key);

describe("Type-specific career details", () => {
  it("requires a name only for each of the seven types", () => {
    for (const type of Object.keys(CAREER_FIELDS) as CareerDraft["type"][]) {
      expect(careerEntryError({ ...blank, type })).not.toBeNull();
      expect(careerEntryError({ ...blank, type, title: "Named entry" })).toBeNull();
    }
  });
  it("skills ask for evidence, not company, dates, location or metrics", () => {
    expect(keys("skill")).toEqual(["title", "description"]);
  });
  it("tools ask for use and context without unrelated fields", () => {
    expect(keys("tool")).toEqual(["title", "description"]);
  });
  it("education retains institution, dates and separate locations but not a metric", () => {
    expect(keys("education")).toEqual(["title", "organisation", "period_start", "period_end", "description", "city", "country"]);
  });
  it("roles retain responsibilities, dates, company, locations and results", () => {
    expect(keys("role")).toEqual(["title", "organisation", "period_start", "period_end", "description", "city", "country", "metric"]);
  });
  it("achievements retain context and measurable outcomes", () => {
    expect(keys("achievement")).toContain("metric");
    expect(keys("achievement")).toContain("description");
  });
  it("certifications retain issuer and issue/expiry dates", () => {
    expect(keys("certification")).toEqual(["title", "organisation", "period_start", "period_end", "description"]);
  });
  it("type switches preserve existing details and expose hidden nonempty values", () => {
    const original = { ...blank, title: "Research", city: "Stockholm", organisation: "Lab", metric: "3 papers", period_start: "2024" };
    const switched = changeCareerType(original, "skill");
    expect(switched).toEqual({ ...original, type: "skill" });
    expect(additionalCareerFields(switched).map((f) => f.key)).toEqual(["organisation", "city", "period_start", "metric"]);
  });
  it("publications retain bibliography separately and group independently of education", () => {
    const paper = { ...blank, id: "p1", type: "publication" as const, title: "Cell research", publication_authors: "A. Researcher, B. Scientist", publication_venue: "Research Journal", publication_date: "2024", publication_link: "10.1234/example", description: "Performed sample analysis" };
    expect(keys("publication")).toEqual(["title", "publication_authors", "publication_venue", "publication_date", "description", "publication_link"]);
    expect(careerEvidence(paper)).toMatchObject({ publication_authors: paper.publication_authors, publication_venue: paper.publication_venue, publication_date: "2024", publication_link: "10.1234/example" });
    expect(groupCareerEntries([paper])[0]?.label).toBe("Publications");
    const layout = buildResumeLayout({ sections: [{ heading: "Publications", bullets: [{ text: "Performed sample analysis", source_entry_ids: [paper.id] }] }], removed: [] }, [paper]);
    expect(layout[0]?.groups[0]?.source).toBeUndefined();
    expect(layout[0]?.groups[0]?.bullets[0]?.text).toBe("Cell research · A. Researcher, B. Scientist · Research Journal · 2024 · 10.1234/example. Performed sample analysis");
  });
});