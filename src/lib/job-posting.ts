// Pure helpers for reading embedded schema.org JobPosting data from a page.

type Json = unknown;

function collect(node: Json, out: Record<string, Json>[]) {
  if (Array.isArray(node)) { node.forEach((n) => collect(n, out)); return; }
  if (!node || typeof node !== "object") return;
  const obj = node as Record<string, Json>;
  const t = obj["@type"];
  if (t === "JobPosting" || (Array.isArray(t) && t.includes("JobPosting"))) out.push(obj);
  if (obj["@graph"]) collect(obj["@graph"], out);
}

function stripTags(s: string) {
  return s.replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

function text(v: Json): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (v && typeof v === "object" && "name" in v) return text((v as { name: Json }).name);
  return null;
}

/** Returns the first JobPosting found in ld+json scripts as readable text, or null. */
export function jobPostingFromHtml(html: string): string | null {
  const postings: Record<string, Json>[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try { collect(JSON.parse((m[1] ?? "").trim()), postings); } catch { /* ignore malformed */ }
  }
  const p = postings[0];
  if (!p) return null;
  const loc = p["jobLocation"];
  const firstLoc = Array.isArray(loc) ? loc[0] : loc;
  const addr = firstLoc && typeof firstLoc === "object" ? (firstLoc as Record<string, Json>)["address"] : null;
  const a = addr && typeof addr === "object" ? (addr as Record<string, Json>) : {};
  const salary = p["baseSalary"] as Record<string, Json> | undefined;
  const sv = salary?.["value"] as Record<string, Json> | undefined;
  const salaryText = sv ? [sv["minValue"], sv["maxValue"]].filter((x) => x != null).join("–") + (salary?.["currency"] ? ` ${salary["currency"]}` : "") + (sv["unitText"] ? ` per ${String(sv["unitText"]).toLowerCase()}` : "") : null;
  const lines = [
    `Title: ${text(p["title"]) ?? ""}`,
    text(p["hiringOrganization"]) && `Company: ${text(p["hiringOrganization"])}`,
    [a["addressLocality"], a["addressRegion"], a["addressCountry"]].map(text).filter(Boolean).length > 0 && `Location: ${[a["addressLocality"], a["addressRegion"], a["addressCountry"]].map(text).filter(Boolean).join(", ")}`,
    p["jobLocationType"] === "TELECOMMUTE" && "Work style: remote",
    text(p["employmentType"]) && `Employment type: ${text(p["employmentType"])}`,
    salaryText && `Salary: ${salaryText}`,
    text(p["validThrough"]) && `Apply by: ${text(p["validThrough"])}`,
    text(p["datePosted"]) && `Posted: ${text(p["datePosted"])}`,
    typeof p["description"] === "string" && `\n${stripTags(p["description"])}`,
  ].filter(Boolean);
  return lines.join("\n");
}
