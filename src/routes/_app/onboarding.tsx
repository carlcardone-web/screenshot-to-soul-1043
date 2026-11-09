import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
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

const TITLES = ["Who you are", "What you've done", "What you're looking for"];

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
      if (step === 1) {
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
      } else if (step === 2) {
        const { count } = await supabase.from("career_entries").select("id", { count: "exact", head: true });
        if (!count) {
          toast.error("Add at least one career entry.");
          return;
        }
        await supabase.from("profiles").update({ onboarding_step: Math.max(3, profile.onboarding_step ?? 1) }).eq("user_id", user.id);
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
      )}

      {step === 2 && <CareerEditor />}

      {step === 3 && (
        <div className="space-y-5">
          <Field label="Target roles"><TagInput value={prefs.target_roles ?? []} onChange={(v) => setJ("target_roles", v)} /></Field>
          <Field label="Industries"><TagInput value={prefs.industries ?? []} onChange={(v) => setJ("industries", v)} /></Field>
          <Field label="Regions"><TagInput value={prefs.regions ?? []} onChange={(v) => setJ("regions", v)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Remote preference">
              <Select value={prefs.remote_pref ?? undefined} onValueChange={(v) => setJ("remote_pref", v as Prefs["remote_pref"])}>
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
        <Button onClick={next} disabled={saving}>
          {saving && <Loader2 className="animate-spin" />}
          {step === 3 ? "Finish" : "Continue"}
        </Button>
      </div>
    </div>
  );
}
