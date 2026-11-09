import { createServerFn } from "@tanstack/react-start";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateResume, type ResumeContent, type ResumeSection } from "@/lib/resume";

const MODEL = "openai/gpt-6-astra" as const;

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
export type ProposedEntry = {
  type: "role" | "achievement" | "education" | "skill" | "tool" | "certification";
  title: string;
  organisation: string | null;
  period_start: string | null;
  period_end: string | null;
  description: string | null;
  metric: string | null;
  tags: string[];
};

export const parseCv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { text: string }) => {
    if (typeof d?.text !== "string" || d.text.trim().length < 20) throw new Error("Paste a bit more of your CV.");
    return { text: d.text.slice(0, 30000) };
  })
  .handler(async ({ data }) => {
    const out = await askJson<{ entries: ProposedEntry[] }>(
      "You split a CV into discrete career entries. Copy facts exactly as written. Never invent employers, dates, numbers or tools. Use null when a field is absent. One entry per role, per notable achievement (with its number in metric), per degree, per certification; group skills and tools as individual short entries.",
      data.text,
      "career_entries",
      {
        type: "object",
        additionalProperties: false,
        required: ["entries"],
        properties: {
          entries: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["type", "title", "organisation", "period_start", "period_end", "description", "metric", "tags"],
              properties: {
                type: { type: "string", enum: ["role", "achievement", "education", "skill", "tool", "certification"] },
                title: str,
                organisation: nstr,
                period_start: nstr,
                period_end: nstr,
                description: nstr,
                metric: nstr,
                tags: strArr,
              },
            },
          },
        },
      },
    );
    return out.entries ?? [];
  });

// ---------- Job extraction ----------
export type ExtractedJob = {
  company: string | null;
  title: string;
  team: string | null;
  location: string | null;
  level: string | null;
  requirements: string[];
  description_text: string;
};

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h\d|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export const extractJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { input: string }) => {
    const input = String(d?.input ?? "").trim();
    if (!input) throw new Error("Paste a URL or the job text.");
    return { input: input.slice(0, 40000) };
  })
  .handler(async ({ data }) => {
    let text = data.input;
    let source_url: string | null = null;
    if (/^https?:\/\/\S+$/i.test(text)) {
      source_url = text;
      try {
        const res = await fetch(text, { headers: { "user-agent": "Mozilla/5.0 Pathfinder" } });
        if (!res.ok) throw new Error(String(res.status));
        text = htmlToText(await res.text()).slice(0, 40000);
      } catch {
        throw new Error("Couldn't open that page. Paste the job text instead.");
      }
      if (text.length < 200) throw new Error("That page had too little text. Paste the job text instead.");
    }
    const job = await askJson<ExtractedJob>(
      "Extract a structured job record from a job posting. Copy facts from the text only; use null when absent. requirements: concise list of each stated requirement or qualification. description_text: a clean plain-text version of the role description (max ~3000 chars).",
      text,
      "job",
      {
        type: "object",
        additionalProperties: false,
        required: ["company", "title", "team", "location", "level", "requirements", "description_text"],
        properties: {
          company: nstr,
          title: str,
          team: nstr,
          location: nstr,
          level: nstr,
          requirements: strArr,
          description_text: str,
        },
      },
    );
    return { ...job, source_url };
  });

// ---------- Resume generation ----------
export const generateResume = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { jobId: string }) => {
    if (typeof d?.jobId !== "string") throw new Error("Missing job");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: job }, { data: entries }, { data: profile }, { data: last }] = await Promise.all([
      supabase.from("jobs").select("*").eq("id", data.jobId).single(),
      supabase.from("career_entries").select("*").order("sort_order"),
      supabase.from("profiles").select("*").maybeSingle(),
      supabase.from("resumes").select("version").eq("job_id", data.jobId).order("version", { ascending: false }).limit(1),
    ]);
    if (!job) throw new Error("Job not found");
    if (!entries?.length) throw new Error("Add some career entries first.");

    const entryPayload = entries.map((e) => ({
      id: e.id,
      type: e.type,
      title: e.title,
      organisation: e.organisation,
      period: [e.period_start, e.period_end].filter(Boolean).join(" – ") || null,
      description: e.description,
      metric: e.metric,
      tags: e.tags,
    }));

    const raw = await askJson<{ summary: { text: string; source_entry_ids: string[] }; sections: ResumeSection[] }>(
      [
        "You tailor a resume to a job using ONLY the candidate's career entries.",
        "Hard rules:",
        "- You may only select, reorder and rephrase existing entries.",
        "- Never introduce any fact, number, tool, employer, title or date that does not appear in the cited entries.",
        "- Every bullet MUST list source_entry_ids: the exact ids of the entries it is based on.",
        "- If you cannot support a point with an entry, leave it out.",
        "Use standard ATS headings such as Experience, Achievements, Education, Skills, Certifications.",
        "In Experience, start bullets for a role with the role title, organisation and period as written in the entry.",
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

    const validated = validateResume(raw, entries.map((e) => e.id));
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
