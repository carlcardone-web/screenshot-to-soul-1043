import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { parseCv, type ProposedEntry } from "@/lib/ai.functions";
import { readCvFile } from "@/lib/read-file";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/tag-input";
import { CareerEditor } from "@/components/career-editor";

export const Route = createFileRoute("/_app/onboarding")({
  head: () => ({
    meta: [
      { title: "Get set up — Pathfinder" },
      { name: "description", content: "Three short steps: who you are, what you've done, what you're looking for." },
      { property: "og:title", content: "Get set up — Pathfinder" },
      { property: "og:description", content: "Three short steps to set up Pathfinder." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Onboarding,
});

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Prefs = Database["public"]["Tables"]["job_preferences"]["Insert"];

const TITLES = ["Upload your CV", "Check your details", "What you're looking for"];

function Field({ label, id, children }: { label: string; id?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function Onboarding() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<Partial<Profile>>({ languages: [] });
  const [prefs, setPrefs] = useState<Prefs>({ user_id: "", target_roles: [], industries: [], regions: [], exclusions: [], currency: "EUR" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const parse = useServerFn(parseCv);
  const [file, setFile] = useState<File | null>(null);
  const [pasted, setPasted] = useState("");
  const [reading, setReading] = useState(false);
  const [proposals, setProposals] = useState<ProposedEntry[]>([]);
  const [parseKey, setParseKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from("profiles").select("*").maybeSingle(),
      supabase.from("job_preferences").select("*").maybeSingle(),
    ]).then(([p, j]) => {
      if (p.data) {
        setProfile(p.data);
        setStep(Math.min(Math.max(p.data.onboarding_step, 1), 3));
      }
      setPrefs(j.data ?? { user_id: user.id, target_roles: [], industries: [], regions: [], exclusions: [], currency: "EUR" });
      setLoading(false);
    });
  }, [user]);

  if (!user || loading) return <Loader2 className="mx-auto mt-24 animate-spin text-muted-foreground" />;

  const setP = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile((s) => ({ ...s, [k]: v }));
  const setJ = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((s) => ({ ...s, [k]: v }));

  const next = async () => {
    setSaving(true);
    try {
      const nextStep = step + 1;
      if (step === 2) {
        const { count } = await supabase.from("career_entries").select("id", { count: "exact", head: true });
        if (!count) {
          toast.error("Confirm at least one career entry.");
          return;
        }
        const { error } = await supabase.from("profiles").upsert(
          {
            user_id: user.id,
            headline: profile.headline ?? null,
            current_role: profile.current_role ?? null,
            years_experience: profile.years_experience ?? null,
            location: profile.location ?? null,
            languages: profile.languages ?? [],
            summary: profile.summary ?? null,
            onboarding_step: Math.max(nextStep, profile.onboarding_step ?? 1),
          },
          { onConflict: "user_id" },
        );
        if (error) throw error;
      } else {
        const { error } = await supabase.from("job_preferences").upsert({ ...prefs, user_id: user.id }, { onConflict: "user_id" });
        if (error) throw error;
        await supabase.from("profiles").update({ onboarding_step: 4 }).eq("user_id", user.id);
        navigate({ to: "/jobs" });
        return;
      }
      setProfile((p) => ({ ...p, onboarding_step: Math.max(nextStep, p.onboarding_step ?? 1) }));
      setStep(nextStep);
      window.scrollTo({ top: 0 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  const readCv = async (skip = false) => {
    if (!skip) {
      setReading(true);
      try {
        const text = file ? await readCvFile(file) : pasted;
        if (text.trim().length < 20) throw new Error("We couldn't find text in that file. Try pasting it instead.");
        const res = await parse({ data: { text } });
        const p = res.profile;
        setProfile((s) => ({
          ...s,
          headline: s.headline || p.headline,
          current_role: s.current_role || p.current_role,
          years_experience: s.years_experience ?? p.years_experience,
          location: s.location || p.location,
          languages: s.languages?.length ? s.languages : p.languages,
          summary: s.summary || p.summary,
        }));
        setProposals(res.entries);
        setParseKey((k) => k + 1);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't read your CV");
        return;
      } finally {
        setReading(false);
      }
    }
    await supabase.from("profiles").update({ onboarding_step: Math.max(2, profile.onboarding_step ?? 1) }).eq("user_id", user.id);
    setStep(2);
  };

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Step {step} of 3</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={3}>
          <div className="h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${(step / 3) * 100}%` }} />
        </div>
        <h1>{TITLES[step - 1]}</h1>
      </div>

      {step === 1 && (
        <div className="space-y-5">
          <p className="text-muted-foreground">
            Upload your CV or resumé and we'll suggest your details and career entries. You'll check every one before it's saved.
          </p>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-secondary px-6 py-12 text-center hover:border-primary">
            <FileUp className="size-6 text-primary" />
            <span className="font-medium">{file ? file.name : "Choose a file"}</span>
            <span className="text-sm text-muted-foreground">PDF, Word (.docx) or text</span>
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPasted("");
              }}
            />
          </label>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or paste the text <span className="h-px flex-1 bg-border" />
          </div>
          <Textarea rows={5} value={pasted} onChange={(e) => { setPasted(e.target.value); setFile(null); }} placeholder="Paste your CV text" />
        </div>
      )}

      {step === 2 && (
        <div className="space-y-10">
          <section className="space-y-5">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Who you are</h3>
        <div className="space-y-5">
          <Field label="Headline" id="headline">
            <Input id="headline" value={profile.headline ?? ""} onChange={(e) => setP("headline", e.target.value)} placeholder="Product designer focused on fintech" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Current role" id="role">
              <Input id="role" value={profile.current_role ?? ""} onChange={(e) => setP("current_role", e.target.value)} />
            </Field>
            <Field label="Years of experience" id="years">
              <Input id="years" type="number" min={0} value={profile.years_experience ?? ""} onChange={(e) => setP("years_experience", e.target.value === "" ? null : Number(e.target.value))} />
            </Field>
          </div>
          <Field label="Location" id="loc">
            <Input id="loc" value={profile.location ?? ""} onChange={(e) => setP("location", e.target.value)} placeholder="Stockholm, Sweden" />
          </Field>
          <Field label="Languages" id="langs">
            <TagInput id="langs" value={profile.languages ?? []} onChange={(v) => setP("languages", v)} placeholder="English, Swedish" />
          </Field>
          <Field label="Summary" id="summary">
            <Textarea id="summary" rows={2} value={profile.summary ?? ""} onChange={(e) => setP("summary", e.target.value)} placeholder="Two lines about you" />
          </Field>
        </div>
                </section>
          <section className="space-y-5">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">What you've done</h3>
            <CareerEditor key={parseKey} initialProposals={proposals} />
          </section>
        </div>
      )}


      {step === 3 && (
        <div className="space-y-5">
          <Field label="Target roles"><TagInput value={prefs.target_roles ?? []} onChange={(v) => setJ("target_roles", v)} /></Field>
          <Field label="Industries"><TagInput value={prefs.industries ?? []} onChange={(v) => setJ("industries", v)} /></Field>
          <Field label="Regions"><TagInput value={prefs.regions ?? []} onChange={(v) => setJ("regions", v)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Remote preference">
              <Select value={prefs.remote_pref ?? ""} onValueChange={(v) => setJ("remote_pref", v as Prefs["remote_pref"])}>
                <SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="onsite">Onsite</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                  <SelectItem value="remote">Remote</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Seniority" id="sen">
              <Input id="sen" value={prefs.seniority ?? ""} onChange={(e) => setJ("seniority", e.target.value)} placeholder="Senior" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <Field label="Salary floor" id="sal">
                <Input id="sal" type="number" min={0} value={prefs.salary_min ?? ""} onChange={(e) => setJ("salary_min", e.target.value === "" ? null : Number(e.target.value))} />
              </Field>
            </div>
            <Field label="Currency" id="cur">
              <Input id="cur" value={prefs.currency ?? ""} onChange={(e) => setJ("currency", e.target.value.toUpperCase())} maxLength={3} />
            </Field>
          </div>
          <Field label="Exclusions"><TagInput value={prefs.exclusions ?? []} onChange={(v) => setJ("exclusions", v)} placeholder="Gambling, defence…" /></Field>
        </div>
      )}

      <div className="flex justify-between border-t border-border pt-6">
        <Button variant="ghost" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>Back</Button>
        {step === 1 ? (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => readCv(true)} disabled={reading}>Skip, add manually</Button>
            <Button onClick={() => readCv()} disabled={reading || (!file && !pasted.trim())}>
              {reading && <Loader2 className="animate-spin" />}
              {reading ? "Reading your CV…" : "Read my CV"}
            </Button>
          </div>
        ) : (
          <Button onClick={next} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {step === 3 ? "Finish" : "Continue"}
          </Button>
        )}
      </div>
    </div>
  );
}
