// Grounded fit analysis: pure validation, deterministic logistics comparison and staleness hash.

export type FitStatus = "demonstrated" | "transferable" | "not_found" | "motivation";
export type FitRequirement = { requirement: string; kind: "must" | "nice"; status: FitStatus; note: string; source_entry_ids: string[] };
export type FitAngle = { text: string; source_entry_ids: string[] };
export type FitGap = { requirement: string; framing: string };
export type LogisticsRow = { label: string; posting: string | null; yours: string | null; result: "match" | "conflict" | "not_stated" };
export type FitContent = { requirements: FitRequirement[]; angles: FitAngle[]; gaps: FitGap[]; logistics: LogisticsRow[] };

type RawFit = { requirements?: Partial<FitRequirement>[]; angles?: Partial<FitAngle>[]; gaps?: Partial<FitGap>[] };

const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Matches must cite only valid entries; otherwise they become "not_found". Uncited angles are dropped. */
export function validateFit(raw: RawFit, allowed: Iterable<string>): Pick<FitContent, "requirements" | "angles" | "gaps"> {
  const ok = new Set(allowed);
  const requirements = (raw.requirements ?? []).flatMap((r): FitRequirement[] => {
    const requirement = String(r?.requirement ?? "").trim();
    if (!requirement) return [];
    const src = [...new Set(ids(r.source_entry_ids))];
    const valid = src.length > 0 && src.every((id) => ok.has(id));
    const kind = r.kind === "nice" ? "nice" : "must";
    // Motivation & personality: soft traits judged from pitch/strengths; citations optional but must be real.
    if (r.status === "motivation") return [{ requirement, kind, status: "motivation", note: String(r.note ?? "").trim(), source_entry_ids: src.filter((id) => ok.has(id)) }];
    const claimed = r.status === "demonstrated" || r.status === "transferable";
    const status: FitStatus = claimed && valid ? (r.status as FitStatus) : "not_found";
    return [{ requirement, kind, status, note: status === "not_found" ? "" : String(r.note ?? "").trim(), source_entry_ids: status === "not_found" ? [] : src }];
  });
  const angles = (raw.angles ?? []).flatMap((a): FitAngle[] => {
    const text = String(a?.text ?? "").trim();
    const src = [...new Set(ids(a?.source_entry_ids))];
    return text && src.length && src.every((id) => ok.has(id)) ? [{ text, source_entry_ids: src }] : [];
  });
  const gapNames = new Set(requirements.filter((r) => r.status === "not_found").map((r) => r.requirement));
  const gaps = (raw.gaps ?? []).flatMap((g): FitGap[] => {
    const requirement = String(g?.requirement ?? "").trim();
    const framing = String(g?.framing ?? "").trim();
    return gapNames.has(requirement) && framing ? [{ requirement, framing }] : [];
  });
  return { requirements, angles, gaps };
}

type JobLike = { work_style: string | null; location: string | null; salary_range: string | null; salary_target?: string | null; posting_deadline: string | null; deadline?: string | null };
type PrefsLike = { work_style: string | null; preferred_locations: string[]; salary_target: string | null; notice_period: string | null } | null;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const firstNumber = (s: string) => {
  const m = s.replace(/(\d)[\s,.](?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/);
  if (!m) return null;
  let n = Number(m[0]);
  if (/\d\s*k\b/i.test(s)) n *= 1000;
  return n;
};

export function compareLogistics(job: JobLike, prefs: PrefsLike): LogisticsRow[] {
  const rows: LogisticsRow[] = [];
  // Work style
  const pw = job.work_style?.trim() || null;
  const yw = prefs?.work_style && prefs.work_style !== "any" ? prefs.work_style : prefs?.work_style === "any" ? "any" : null;
  rows.push({ label: "Work style", posting: pw, yours: yw, result: !pw || !yw ? "not_stated" : yw === "any" || norm(pw).includes(norm(yw)) ? "match" : "conflict" });
  // Location
  const pl = job.location?.trim() || null;
  const locs = prefs?.preferred_locations ?? [];
  const remote = pw ? /remote/i.test(pw) : false;
  rows.push({ label: "Location", posting: pl, yours: locs.length ? locs.join(", ") : null, result: !pl || !locs.length ? "not_stated" : remote || locs.some((l) => pl.toLowerCase().includes(l.toLowerCase().trim()) || /remote/i.test(l) && remote) ? "match" : "conflict" });
  // Salary
  const ps = job.salary_range?.trim() || null;
  const ys = job.salary_target?.trim() || prefs?.salary_target?.trim() || null;
  let sr: LogisticsRow["result"] = "not_stated";
  if (ps && ys) {
    const nums = (ps.replace(/(\d)[\s,.](?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    const top = nums.length ? Math.max(...nums) * (/\d\s*k\b/i.test(ps) ? 1000 : 1) : null;
    const target = firstNumber(ys);
    sr = top == null || target == null ? "not_stated" : top >= target ? "match" : "conflict";
  }
  rows.push({ label: "Salary", posting: ps, yours: ys, result: sr });
  // Deadline vs notice period: informational, never judged
  const pd = job.deadline?.trim() || job.posting_deadline?.trim() || null;
  const np = prefs?.notice_period?.trim() || null;
  rows.push({ label: "Deadline / notice period", posting: pd, yours: np, result: "not_stated" });
  return rows;
}

/** Small stable string hash (djb2) over the analysis inputs. */
export function fitInputsHash(parts: unknown): string {
  const s = JSON.stringify(parts);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function fitHashInputs(
  job: { must_haves: string[]; nice_to_haves: string[]; responsibilities: string[]; work_style: string | null; location: string | null; salary_range: string | null; salary_target: string | null; posting_deadline: string | null; deadline: string | null },
  entries: { id: string; title: string; description: string | null; metric: string | null; tags: string[]; publication_authors?: string | null; publication_venue?: string | null; publication_date?: string | null; publication_link?: string | null }[],
  prefs: PrefsLike & { pitch?: string | null; emphasis_themes?: string[] } | null,
) {
  return fitInputsHash({
    j: [job.must_haves, job.nice_to_haves, job.responsibilities, job.work_style, job.location, job.salary_range, job.salary_target, job.posting_deadline, job.deadline],
    e: [...entries].sort((a, b) => a.id.localeCompare(b.id)).map((e) => [e.id, e.title, e.description, e.metric, e.tags, e.publication_authors ?? null, e.publication_venue ?? null, e.publication_date ?? null, e.publication_link ?? null]),
    p: prefs ? [prefs.work_style, prefs.preferred_locations, prefs.salary_target, prefs.notice_period, prefs.pitch ?? null, prefs.emphasis_themes ?? []] : null,
  });
}
