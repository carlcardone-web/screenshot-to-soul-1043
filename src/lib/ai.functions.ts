import { letterGreeting, validateCoverLetter } from "@/lib/cover-letter";
import { placeBullets } from "@/lib/resume-sections";
import { createServerFn } from "@tanstack/react-start";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateResume, type ResumeContent, type ResumeSection } from "@/lib/resume";
import { selectResumeEntries } from "@/lib/resume-selection";
import { citedIds, validateDraft } from "@/lib/resume-edit";
import { careerEvidence, type CareerDraft } from "@/lib/career-fields";
import { separateCareerLocation } from "@/lib/career-location";
import { jobPostingFromHtml } from "@/lib/job-posting";
import { compareLogistics, fitHashInputs, validateFit, type FitContent } from "@/lib/fit";
import { z } from "zod";
import { consultationEntrySchema, consultationMessageSchema, consultationProposalSchema } from "@/lib/consultation";

const MODEL = "openai/gpt-6-astra" as const;

export const loadConsultation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("career_consultations").select("*").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Couldn't load your consultation.");
    return { messages: z.array(consultationMessageSchema).parse(data?.messages ?? []), proposals: z.array(consultationProposalSchema).parse(data?.proposals ?? []) };
  });

export const restartConsultation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("career_consultations").upsert({ user_id: context.userId, messages: [], proposals: [], updated_at: new Date().toISOString() });
    if (error) throw new Error("Couldn't restart your consultation.");
    return { ok: true };
  });

export const approveConsultation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string(), entry: consultationEntrySchema, target_entry_id: z.string().nullable().default(null) }).parse(input))
  .handler(async ({ data, context }) => {
    if (data.target_entry_id) {
      const { data: saved, error: loadError } = await context.supabase.from("career_consultations").select("proposals, updated_at").eq("user_id", context.userId).single();
      if (loadError) throw new Error("Couldn't load this suggestion.");
      const all = z.array(consultationProposalSchema).parse(saved.proposals);
      const proposal = all.find((p) => p.id === data.id);
      if (!proposal) throw new Error("This suggestion was already applied or dismissed.");
      const updated = await context.supabase.from("career_entries").update(separateCareerLocation(data.entry)).eq("id", data.target_entry_id).eq("user_id", context.userId).select("id");
      if (updated.error || !updated.data?.length) throw new Error("Couldn't update that career entry.");
      await context.supabase.from("career_consultations").update({ proposals: all.filter((p) => p.id !== data.id), updated_at: new Date().toISOString() }).eq("user_id", context.userId);
      return { id: data.target_entry_id };
    }
    const { data: id, error } = await context.supabase.rpc("approve_consultation_proposal", { proposal_id: data.id, edited_entry: separateCareerLocation(data.entry) });
    if (error) throw new Error("Couldn't save this suggestion. It may already have been saved or dismissed.");
    if (data.entry.appearance_role || data.entry.appearance_link) {
      const extra = await context.supabase.from("career_entries").update({ appearance_role: data.entry.appearance_role, appearance_link: data.entry.appearance_link }).eq("id", id).eq("user_id", context.userId);
      if (extra.error) throw new Error("The entry was added, but its appearance role and link weren't saved. Add them on the Career page.");
    }
    return { id };
  });

export const dismissConsultation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: saved, error } = await context.supabase.from("career_consultations").select("proposals, updated_at").eq("user_id", context.userId).single();
    if (error) throw new Error("Couldn't load this suggestion.");
    const proposals = z.array(consultationProposalSchema).parse(saved.proposals).filter((p) => p.id !== data.id);
    const result = await context.supabase.from("career_consultations").update({ proposals, updated_at: new Date().toISOString() }).eq("user_id", context.userId).eq("updated_at", saved.updated_at).select("user_id");
    if (result.error || !result.data?.length) throw new Error("The consultation changed. Reopen it before dismissing this suggestion.");
    return { proposals };
  });

type Schema = Record<string, unknown>;

async function askJson<T>(system: string, user: string, name: string, schema: Schema): Promise<T> {
  try {
    const res = await generateResponse({
      model: MODEL,
      instructions: system,
      input: [{ role: "user", content: user }],
      text: { format: { type: "json_schema", name, schema, strict: true } },
    });
    const r = res as unknown as {
      output_text?: string;
      output?: { type: string; content?: { type: string; text?: string }[] }[];
    };
    let text = r.output_text ?? "";
    if (!text) {
      for (const item of r.output ?? []) {
        for (const c of item.content ?? []) if (c.type === "output_text" && c.text) text += c.text;
      }
    }
    return JSON.parse(text) as T;
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("AI gateway error", e.code, e.httpStatus);
      if (e.httpStatus === 429) throw new Error("The AI is busy right now. Try again in a minute.");
      if (e.httpStatus === 402) throw new Error("AI credits are used up. Add credits to continue.");
      throw new Error("The AI request failed. Please try again.");
    }
    throw e;
  }
}

const str = { type: "string" };
const nstr = { type: ["string", "null"] };
const strArr = { type: "array", items: str };

// ---------- CV parsing ----------
export type ParsedProfile = {
  headline: string | null;
  current_role: string | null;
  years_experience: number | null;
  location: string | null;
  languages: string[];
  summary: string | null;
};

export type ProposedEntry = CareerDraft;

export const parseCv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { text: string }) => {
    if (typeof d?.text !== "string" || d.text.trim().length < 20) throw new Error("Paste a bit more of your CV.");
    return { text: d.text.slice(0, 30000) };
  })
  .handler(async ({ data }) => {
    const out = await askJson<{ profile: ParsedProfile; entries: ProposedEntry[] }>(
      "You split a CV into discrete career entries. Copy facts exactly as written. Never invent employers, dates, numbers or tools. Use null when a field is absent. Every entry has separate city and country fields: copy only its explicitly stated location, preserving stated region/state with the city. Never infer country from city, employer, or the profile location. Location metadata must not be repeated in title, organisation, description, metric or tags. Description contains actual responsibilities or accomplishments only; preserve geographic mentions that are substantive work facts, such as markets served. One entry per role, per notable achievement (with its number in metric), per degree, per certification, per explicitly stated voluntary/unpaid role (type volunteer, like a role), per explicitly stated talk, podcast, panel or media appearance (type appearance: organisation = event or outlet, period_start = date, appearance_role = speaker/guest/etc., appearance_link), per explicitly identified authored or co-authored publication; publications use title for the paper name, description for the applicant contribution, and publication_authors, publication_venue, publication_date and publication_link for explicitly stated bibliographic metadata (null otherwise). Do not infer authorship from lab employment or turn training into certification. Keep thesis work under education unless explicitly listed as a publication. group skills and tools as individual short entries. Also fill profile: headline (as written, or the most recent title), current_role, years_experience (only if stated or clearly computable from dates, else null), location, languages, summary (max 2 lines, from the CV's own words).",
      data.text,
      "career_entries",
      {
        type: "object",
        additionalProperties: false,
        required: ["profile", "entries"],
        properties: {
          profile: {
            type: "object",
            additionalProperties: false,
            required: ["headline", "current_role", "years_experience", "location", "languages", "summary"],
            properties: {
              headline: nstr,
              current_role: nstr,
              years_experience: { type: ["integer", "null"] },
              location: nstr,
              languages: strArr,
              summary: nstr,
            },
          },
          entries: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["type", "title", "organisation", "city", "country", "period_start", "period_end", "description", "metric", "tags", "publication_authors", "publication_venue", "publication_date", "publication_link", "appearance_role", "appearance_link"],
              properties: {
                type: { type: "string", enum: ["role", "achievement", "education", "skill", "tool", "certification", "publication", "appearance", "volunteer"] },
                title: str,
                organisation: nstr,
                city: nstr,
                country: nstr,
                period_start: nstr,
                period_end: nstr,
                description: nstr,
                metric: nstr,
                tags: strArr,
                publication_authors: nstr, publication_venue: nstr, publication_date: nstr, publication_link: nstr, appearance_role: nstr, appearance_link: nstr,
              },
            },
          },
        },
      },
    );
    return { profile: out.profile, entries: (out.entries ?? []).map(separateCareerLocation) };
  });

// ---------- Job extraction ----------
export type ExtractedJob = {
  company: string | null;
  title: string;
  team: string | null;
  location: string | null;
  level: string | null;
  work_style: string | null;
  employment_type: string | null;
  salary_range: string | null;
  posting_deadline: string | null;
  responsibilities: string[];
  must_haves: string[];
  nice_to_haves: string[];
  skills: string[];
  company_about: string | null;
  company_values: string[];
  benefits: string[];
  apply_steps: string | null;
  requirements: string[];
  description_text: string;
};

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h\d|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

const JOB_INSTRUCTIONS = [
  "Extract ONE structured job record from the text. The text may be a whole copied web page: ignore navigation, cookie banners, footers, other job listings, 'similar jobs' and ads; focus only on the main job posting.",
  "Copy facts from the posting only; never invent. Use null or [] when not stated.",
  "work_style: remote / hybrid / on-site if stated. employment_type: e.g. full-time, part-time, contract. salary_range: as written. posting_deadline: application deadline as written.",
  "responsibilities: concise bullets of what the person will do.",
  "must_haves: required qualifications/experience. nice_to_haves: preferred/meritorious/bonus items. Split carefully based on wording ('required', 'must' vs 'nice to have', 'meritorious', 'bonus', 'preferred'). If unclear, put in must_haves.",
  "skills: specific skills, tools, platforms and languages mentioned (short names).",
  "company_about: 1–3 sentences on what the company does, from the posting. company_values: stated values/culture keywords. benefits: stated perks.",
  "apply_steps: how to apply / process and any contact person named in the posting, as written.",
  "requirements: must_haves followed by nice_to_haves.",
  "description_text: clean plain-text version of the role description only (max ~3000 chars).",
].join("\n");

const JOB_SCHEMA: Schema = {
  type: "object",
  additionalProperties: false,
  required: ["company", "title", "team", "location", "level", "work_style", "employment_type", "salary_range", "posting_deadline", "responsibilities", "must_haves", "nice_to_haves", "skills", "company_about", "company_values", "benefits", "apply_steps", "requirements", "description_text"],
  properties: {
    company: nstr, title: str, team: nstr, location: nstr, level: nstr,
    work_style: nstr, employment_type: nstr, salary_range: nstr, posting_deadline: nstr,
    responsibilities: strArr, must_haves: strArr, nice_to_haves: strArr, skills: strArr,
    company_about: nstr, company_values: strArr, benefits: strArr, apply_steps: nstr,
    requirements: strArr, description_text: str,
  },
};

const structureJob = (text: string) => askJson<ExtractedJob>(JOB_INSTRUCTIONS, text, "job", JOB_SCHEMA);

export const extractJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { url?: string; text?: string }) => {
    const url = String(d?.url ?? "").trim();
    const text = String(d?.text ?? "").trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) throw new Error("That doesn't look like a link.");
    if (!url && !text) throw new Error("Paste a job link or the job text.");
    return { url, text: text.slice(0, 40000) };
  })
  .handler(async ({ data }) => {
    let text = data.text;
    const source_url: string | null = data.url || null;
    if (!text && source_url) {
      let html = "";
      try {
        const res = await fetch(source_url, { headers: { "user-agent": "Mozilla/5.0 Pathfinder" } });
        if (!res.ok) throw new Error(String(res.status));
        html = await res.text();
      } catch {
        throw new Error("Couldn't open that page. Paste the job text instead.");
      }
      const structured = jobPostingFromHtml(html);
      text = (structured && structured.length > 200 ? structured : htmlToText(html)).slice(0, 40000);
      if (text.length < 200) throw new Error("That page had too little text. Paste the job text instead.");
    }
    const job = await structureJob(text);
    return { ...job, source_url };
  });

export const reextractJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { jobId: string }) => {
    if (typeof d?.jobId !== "string") throw new Error("Missing job");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: job } = await context.supabase.from("jobs").select("*").eq("id", data.jobId).single();
    if (!job) throw new Error("Job not found");
    const source = [job.title && `Title: ${job.title}`, job.company && `Company: ${job.company}`, job.location && `Location: ${job.location}`, job.requirements.length && `Requirements:\n- ${job.requirements.join("\n- ")}`, job.description_text].filter(Boolean).join("\n");
    if (source.length < 50) throw new Error("This job has too little saved text to re-read.");
    const x = await structureJob(source);
    const patch = {
      team: job.team ?? x.team, level: job.level ?? x.level, location: job.location ?? x.location,
      work_style: x.work_style, employment_type: x.employment_type, salary_range: x.salary_range, posting_deadline: x.posting_deadline,
      responsibilities: x.responsibilities, must_haves: x.must_haves, nice_to_haves: x.nice_to_haves, skills: x.skills,
      company_about: x.company_about, company_values: x.company_values, benefits: x.benefits, apply_steps: x.apply_steps,
      requirements: x.requirements.length ? x.requirements : job.requirements,
    };
    const { data: saved, error } = await context.supabase.from("jobs").update(patch).eq("id", job.id).select().single();
    if (error) throw new Error(error.message);
    return saved;
  });

// ---------- Fit analysis ----------
export const analyzeFit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { jobId: string }) => {
    if (typeof d?.jobId !== "string") throw new Error("Missing job");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: job }, { data: entries }, { data: prefs }] = await Promise.all([
      supabase.from("jobs").select("*").eq("id", data.jobId).single(),
      supabase.from("career_entries").select("*"),
      supabase.from("user_preferences").select("*").maybeSingle(),
    ]);
    if (!job) throw new Error("Job not found");
    const list = entries ?? [];
    if (!list.length) throw new Error("Add some career entries first.");
    const must = job.must_haves.length ? job.must_haves : job.requirements;
    if (!must.length && !job.nice_to_haves.length) throw new Error("This job has no requirements yet. Re-read the posting first.");
    const req = {
      type: "object", additionalProperties: false,
      required: ["requirement", "kind", "status", "note", "source_entry_ids"],
      properties: { requirement: str, kind: { type: "string", enum: ["must", "nice"] }, status: { type: "string", enum: ["demonstrated", "transferable", "not_found", "motivation"] }, note: str, source_entry_ids: strArr },
    };
    const raw = await askJson<Parameters<typeof validateFit>[0]>(
      [
        "You audit a candidate's fit for a job using ONLY their career entries and stated preferences. No scores or percentages.",
        "First prepare the requirement list: split a line that asks for several distinct things into separate items (keep its kind); drop lenient conditions that ask for nothing (e.g. 'no experience required').",
        "Then give each item exactly one status:",
        "- demonstrated: an entry shows the same skill, tool or task actually performed (not merely a similar setting). Cite the entry ids. note must name the exact detail relied on, e.g. 'Sales Associate: daily customer sales'.",
        "- transferable: an entry shows a different but clearly related skill or context. Cite ids. note names the detail and, in one line, why it carries over.",
        "- not_found: an auditable skill, tool, qualification or experience that no entry supports. Empty ids and empty note. Do not guess or flatter.",
        "- motivation: a soft trait, interest, attitude or cultural expectation (e.g. 'passionate about influencer marketing', 'curious', 'thrives on change'). Never treat these as experience gaps. note: if the pitch or strengths reflect it, say which words; otherwise give a short cover-letter or interview talking point. Cite entry ids only if an entry genuinely reflects it.",
        "angles: 2–3 concrete talking points linking the candidate's pitch/strengths to the job's responsibilities, each citing entry ids.",
        "gaps: for each not_found item, one honest sentence on how to frame it without claiming experience they don't have.",
        "Never invent facts, numbers or tools.",
      ].join("\n"),
      JSON.stringify({
        job: { title: job.title, company: job.company, must_haves: must, nice_to_haves: job.nice_to_haves, responsibilities: job.responsibilities, company_values: job.company_values },
        preferences: prefs ? { pitch: prefs.pitch, emphasis_themes: prefs.emphasis_themes } : null,
        career_entries: list.map(careerEvidence),
      }),
      "fit",
      {
        type: "object", additionalProperties: false, required: ["requirements", "angles", "gaps"],
        properties: {
          requirements: { type: "array", items: req },
          angles: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "source_entry_ids"], properties: { text: str, source_entry_ids: strArr } } },
          gaps: { type: "array", items: { type: "object", additionalProperties: false, required: ["requirement", "framing"], properties: { requirement: str, framing: str } } },
        },
      },
    );
    const content: FitContent = { ...validateFit(raw, list.map((e) => e.id)), logistics: compareLogistics(job, prefs) };
    const inputs_hash = fitHashInputs(job, list, prefs);
    const { data: saved, error } = await supabase
      .from("fit_analyses")
      .upsert({ job_id: job.id, user_id: userId, content_json: content as never, inputs_hash, created_at: new Date().toISOString() }, { onConflict: "job_id" })
      .select().single();
    if (error) throw new Error(error.message);
    return saved;
  });

// ---------- Resume generation ----------
export const generateResume = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { jobId: string; selectedEntryIds?: string[] }) => {
    if (typeof d?.jobId !== "string") throw new Error("Missing job");
    if (d.selectedEntryIds !== undefined && (!Array.isArray(d.selectedEntryIds) || d.selectedEntryIds.some((id) => typeof id !== "string"))) throw new Error("Invalid career entry selection.");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: job }, { data: allEntries }, { data: profile }, { data: last }] = await Promise.all([
      supabase.from("jobs").select("*").eq("id", data.jobId).single(),
      supabase.from("career_entries").select("*").order("sort_order"),
      supabase.from("profiles").select("*").maybeSingle(),
      supabase.from("resumes").select("version").eq("job_id", data.jobId).order("version", { ascending: false }).limit(1),
    ]);
    if (!job) throw new Error("Job not found");
    const entries = selectResumeEntries(allEntries ?? [], data.selectedEntryIds);
    if (!entries.length) throw new Error("Select at least one career entry for this role.");

    const entryPayload = entries.map(careerEvidence);

    const raw = await askJson<{ summary: { text: string; source_entry_ids: string[] }; sections: ResumeSection[] }>(
      [
        "You tailor a resume to a job using ONLY the candidate's career entries.",
        "Hard rules:",
        "- You may only select, reorder and rephrase existing entries.",
        "- Never introduce any fact, number, tool, employer, title or date that does not appear in the cited entries.",
        "- Every bullet MUST list source_entry_ids: the exact ids of the entries it is based on.",
        "- If you cannot support a point with an entry, leave it out.",
        "Group bullets by the cited entry type: role → Experience, volunteer → Volunteering, education → Education, achievement → Achievements, certification → Certifications, publication → Publications, appearance → Appearances, skill/tool → Skills. Headings are re-derived from cited types afterwards, so never put role or employer content under Skills; Skills bullets cite only skill/tool entries and are short names.",
        "In Experience, start bullets for a role with the role title, organisation and period as written in the entry.",
        "Publications: cite a single publication entry per bullet. Include its supplied bibliographic metadata and contribution only. Never treat its journal as an employer or infer authorship or responsibilities from its title.",
        "Summary: 1–2 sentences, also cited.",
      ].join("\n"),
      JSON.stringify({
        job: { title: job.title, company: job.company, level: job.level, requirements: job.requirements, description: job.description_text?.slice(0, 4000) },
        candidate: { headline: profile?.headline, current_role: profile?.current_role, years_experience: profile?.years_experience },
        career_entries: entryPayload,
      }),
      "resume",
      {
        type: "object",
        additionalProperties: false,
        required: ["summary", "sections"],
        properties: {
          summary: {
            type: "object",
            additionalProperties: false,
            required: ["text", "source_entry_ids"],
            properties: { text: str, source_entry_ids: strArr },
          },
          sections: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["heading", "bullets"],
              properties: {
                heading: str,
                bullets: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["text", "source_entry_ids"],
                    properties: { text: str, source_entry_ids: strArr },
                  },
                },
              },
            },
          },
        },
      },
    );

    const checked = validateResume(raw, entries.map((e) => e.id));
    const validated = { ...checked, sections: placeBullets(checked.sections, entries) };
    const content: ResumeContent = {
      headline: profile?.headline ?? undefined,
      ...validated,
    };
    const version = (last?.[0]?.version ?? 0) + 1;
    const { data: saved, error } = await supabase
      .from("resumes")
      .insert({ user_id: userId, job_id: job.id, version, content_json: content as never })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return saved;
  });

// ---------- Cover letter generation ----------
export const generateCoverLetter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { jobId: string; selectedEntryIds?: string[]; name?: string }) => {
    if (typeof d?.jobId !== "string") throw new Error("Missing job");
    if (d.selectedEntryIds !== undefined && (!Array.isArray(d.selectedEntryIds) || d.selectedEntryIds.some((id) => typeof id !== "string"))) throw new Error("Invalid career entry selection.");
    return { ...d, name: typeof d.name === "string" ? d.name.slice(0, 200) : "" };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: job }, { data: allEntries }, { data: prefs }, { data: contacts }, { data: last }] = await Promise.all([
      supabase.from("jobs").select("*").eq("id", data.jobId).single(),
      supabase.from("career_entries").select("*").order("sort_order"),
      supabase.from("user_preferences").select("*").maybeSingle(),
      supabase.from("job_contacts").select("*").eq("job_id", data.jobId).order("created_at"),
      supabase.from("cover_letters").select("version").eq("job_id", data.jobId).order("version", { ascending: false }).limit(1),
    ]);
    if (!job) throw new Error("Job not found");
    const entries = selectResumeEntries(allEntries ?? [], data.selectedEntryIds);
    if (!entries.length) throw new Error("Select at least one career entry for this role.");
    const contact = (contacts ?? []).find((c) => c.relationship === "hiring manager") ?? contacts?.[0];
    const raw = await askJson<{ opening: string; body: { text: string; source_entry_ids: string[] }[]; motivation: string; closing: string }>(
      [
        "You write a one-page cover letter in standard structure, in the language of the job posting.",
        "opening: 2–3 sentences naming the exact role and company and a concise hook of why the candidate fits.",
        "body: 2–3 paragraphs, each connecting one or two of the job's key requirements or responsibilities to concrete evidence from the career entries. Every body paragraph MUST list source_entry_ids of the entries it uses.",
        "motivation: why this company and role, using the company's about/values/themes and the candidate's pitch and emphasis themes. No claims about past work here.",
        "closing: short call to action expressing interest in an interview. Do not include greeting or sign-off.",
        "Hard rules: never introduce any employer, title, number, tool, date or achievement not present in the cited entries. Do not mention salary or notice period. Warm, confident, specific; no clichés, no exaggeration.",
      ].join("\n"),
      JSON.stringify({
        job: { title: job.title, company: job.company, team: job.team, responsibilities: job.responsibilities, must_haves: job.must_haves.length ? job.must_haves : job.requirements, nice_to_haves: job.nice_to_haves, skills: job.skills, company_about: job.company_about, company_values: job.company_values, company_themes: job.company_themes, description: job.description_text?.slice(0, 3000) },
        candidate: { pitch: prefs?.pitch, emphasis_themes: prefs?.emphasis_themes, job_notes: job.notes, referral: job.referral_source },
        career_entries: entries.map(careerEvidence),
      }),
      "cover_letter",
      {
        type: "object", additionalProperties: false, required: ["opening", "body", "motivation", "closing"],
        properties: {
          opening: str, motivation: str, closing: str,
          body: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "source_entry_ids"], properties: { text: str, source_entry_ids: strArr } } },
        },
      },
    );
    const content = validateCoverLetter(raw, entries.map((e) => e.id), letterGreeting(contact?.name), data.name);
    const { data: saved, error } = await supabase
      .from("cover_letters")
      .insert({ user_id: userId, job_id: job.id, version: (last?.[0]?.version ?? 0) + 1, contact_id: contact?.id ?? null, content_json: content as never })
      .select().single();
    if (error) throw new Error(error.message);
    return saved;
  });

// ---------- Resume drafts (edited versions keep their sources) ----------
export const saveResumeDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { parentId: string; content: ResumeContent }) => {
    if (typeof d?.parentId !== "string" || !d.content || !Array.isArray(d.content.sections)) throw new Error("Invalid draft.");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: parent }, { data: owned }] = await Promise.all([
      supabase.from("resumes").select("*").eq("id", data.parentId).single(),
      supabase.from("career_entries").select("id, type"),
    ]);
    if (!parent) throw new Error("Resume version not found.");
    const { data: last } = await supabase.from("resumes").select("version").eq("job_id", parent.job_id).order("version", { ascending: false }).limit(1);
    const checked = validateDraft(data.content, parent.content_json as unknown as ResumeContent, (owned ?? []).map((e) => e.id));
    const content: ResumeContent = { ...checked, sections: placeBullets(checked.sections, owned ?? []) };
    const { data: saved, error } = await supabase
      .from("resumes")
      .insert({ user_id: userId, job_id: parent.job_id, version: (last?.[0]?.version ?? 0) + 1, content_json: content as never, parent_id: parent.id, edited: true, template: parent.template })
      .select().single();
    if (error) throw new Error(error.message);
    return saved;
  });

export const suggestResumeEdits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { resumeId: string; instruction?: string; lines: { key: string; text: string; source_entry_ids: string[] }[] }) => {
    if (typeof d?.resumeId !== "string" || !Array.isArray(d.lines) || d.lines.length === 0 || d.lines.length > 60) throw new Error("Choose lines to improve.");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: resume } = await supabase.from("resumes").select("*").eq("id", data.resumeId).single();
    if (!resume) throw new Error("Resume version not found.");
    const cited = new Set(citedIds(resume.content_json as unknown as ResumeContent));
    const lines = data.lines.filter((l) => typeof l.key === "string" && typeof l.text === "string" && Array.isArray(l.source_entry_ids) && l.source_entry_ids.length > 0 && l.source_entry_ids.every((id) => cited.has(id)));
    if (!lines.length) throw new Error("Those lines can't be improved.");
    const ids = [...new Set(lines.flatMap((l) => l.source_entry_ids))];
    const [{ data: job }, { data: entries }, { data: fit }] = await Promise.all([
      supabase.from("jobs").select("title, company, must_haves, nice_to_haves, requirements, skills").eq("id", resume.job_id).single(),
      supabase.from("career_entries").select("*").in("id", ids),
      supabase.from("fit_analyses").select("content_json").eq("job_id", resume.job_id).maybeSingle(),
    ]);
    const fitContent = fit?.content_json as unknown as FitContent | undefined;
    const raw = await askJson<{ suggestions: { key: string; text: string; why: string }[] }>(
      [
        "You polish resume lines for a specific job. Rewrite each line to be sharper and closer to the job's language.",
        "Hard rules: use ONLY facts in that line's cited career entries. Never add numbers, tools, employers, titles or dates that are not in them.",
        "Prioritise requirements the fit analysis marks demonstrated or transferable, and must-haves. Never claim anything the fit analysis marks not_found.",
        "If the user gives an instruction (tone, focus, length, wording), follow it within the hard rules; then always return a rewrite.",
        "Keep the same key. If a line is already strong and there is no instruction, omit it. 'why' is one short sentence naming the requirement it now targets.",
      ].join("\n"),
      JSON.stringify({
        job,
        fit: fitContent ? { requirements: fitContent.requirements.map((r) => ({ requirement: r.requirement, kind: r.kind, status: r.status })), angles: fitContent.angles.map((a) => a.text) } : null,
        entries: (entries ?? []).map(careerEvidence),
        lines,
        instruction: typeof data.instruction === "string" ? data.instruction.trim().slice(0, 500) || null : null,
      }),
      "resume_suggestions",
      { type: "object", additionalProperties: false, required: ["suggestions"], properties: { suggestions: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "text", "why"], properties: { key: str, text: str, why: str } } } } },
    );
    const keys = new Set(lines.map((l) => l.key));
    return { suggestions: (raw.suggestions ?? []).filter((s) => keys.has(s.key) && s.text?.trim()).map((s) => ({ key: s.key, text: s.text.trim(), why: s.why?.trim() ?? "" })), usedFit: Boolean(fitContent) };
  });
