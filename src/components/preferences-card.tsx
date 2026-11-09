import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/tag-input";

type Prefs = Database["public"]["Tables"]["user_preferences"]["Row"];
type Patch = Partial<Omit<Prefs, "user_id" | "updated_at">>;

export function PreferencesCard() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("user_preferences").select("*").maybeSingle().then(({ data }) =>
      setPrefs(data ?? { user_id: user.id, salary_target: null, work_style: null, preferred_locations: [], notice_period: null, emphasis_themes: [], pitch: null, updated_at: "" }));
  }, [user]);

  if (!prefs || !user) return null;

  const save = async (patch: Patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    const { error } = await supabase.from("user_preferences").upsert({ ...next, user_id: user.id, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message);
  };
  const text = (key: "salary_target" | "notice_period", label: string, placeholder: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`pref-${key}`}>{label}</Label>
      <Input id={`pref-${key}`} defaultValue={prefs[key] ?? ""} placeholder={placeholder} onBlur={(e) => e.target.value !== (prefs[key] ?? "") && save({ [key]: e.target.value || null })} />
    </div>
  );

  return (
    <section aria-label="Your preferences" className="space-y-4 rounded-xl border border-border p-5 beam">
      <div>
        <h2 className="text-lg font-medium">Your preferences</h2>
        <p className="mt-1 text-sm text-muted-foreground">Set once and reused for every job, cover letter and fit check.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {text("salary_target", "Target salary", "e.g. 45 000 SEK / month")}
        <div className="space-y-1.5">
          <Label>Work style</Label>
          <Select value={prefs.work_style ?? ""} onValueChange={(v) => save({ work_style: v })}>
            <SelectTrigger aria-label="Work style"><SelectValue placeholder="Any" /></SelectTrigger>
            <SelectContent>{["remote", "hybrid", "on-site", "any"].map((w) => <SelectItem key={w} value={w}>{w.charAt(0).toUpperCase() + w.slice(1)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {text("notice_period", "Notice period", "e.g. 3 months")}
      </div>
      <div className="space-y-1.5"><Label>Preferred locations</Label><TagInput value={prefs.preferred_locations} onChange={(v) => save({ preferred_locations: v })} /></div>
      <div className="space-y-1.5"><Label>Strengths and values to emphasise</Label><TagInput value={prefs.emphasis_themes} onChange={(v) => save({ emphasis_themes: v })} /></div>
      <div className="space-y-1.5">
        <Label htmlFor="pref-pitch">Your pitch</Label>
        <Textarea id="pref-pitch" rows={3} defaultValue={prefs.pitch ?? ""} placeholder="Two or three sentences on who you are and what you're looking for." onBlur={(e) => e.target.value !== (prefs.pitch ?? "") && save({ pitch: e.target.value || null })} />
      </div>
    </section>
  );
}
