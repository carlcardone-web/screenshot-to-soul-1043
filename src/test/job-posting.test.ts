import { describe, expect, it } from "vitest";
import { jobPostingFromHtml } from "@/lib/job-posting";

describe("jobPostingFromHtml", () => {
  it("reads an embedded JobPosting inside a graph", () => {
    const ld = { "@graph": [{ "@type": "WebPage" }, { "@type": "JobPosting", title: "Influencer Marketing", hiringOrganization: { name: "Jollyroom" }, jobLocation: { address: { addressLocality: "Gothenburg", addressCountry: "SE" } }, baseSalary: { currency: "SEK", value: { minValue: 40000, maxValue: 50000, unitText: "MONTH" } }, description: "<p>Run campaigns</p><ul><li>3 years experience</li></ul>" }] };
    const out = jobPostingFromHtml(`<html><script type="application/ld+json">${JSON.stringify(ld)}</script></html>`)!;
    expect(out).toContain("Title: Influencer Marketing");
    expect(out).toContain("Company: Jollyroom");
    expect(out).toContain("Location: Gothenburg, SE");
    expect(out).toContain("Salary: 40000–50000 SEK per month");
    expect(out).toContain("3 years experience");
  });
  it("returns null without a JobPosting", () => {
    expect(jobPostingFromHtml(`<script type="application/ld+json">{"@type":"Organization"}</script>`)).toBeNull();
  });
});
