import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Pencil, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { suggestResumeEdits } from "@/lib/ai.functions";
import type { ResumeBullet, ResumeContent } from "@/lib/resume";
import { applyBulletEdit, setHeadingLabel } from "@/lib/resume-edit";
import { CareerEntryForm } from "@/components/career-entry-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

type Entry = Database["public"]["Tables"]["career_entries"]["Row"];
export type LineTarget = { key?: string; heading: string };

export function findBullet(content: ResumeContent, key?: string): ResumeBullet | null {
  if (!key) return null;
  if (key === "summary") return content.summary ?? null;
  for (const s of content.sections) for (const b of s.bullets) if (b.key === key) return b;
  return null;
}

export function ResumeLineEditor({ target, onClose, content, resumeId, byId, userId, onSaveDraft, onEntrySaved }: {
  target: LineTarget | null;
  onClose: () => void;
  content: ResumeContent;
  resumeId: string;
  byId: Map<string, Entry>;
  userId: string;
  onSaveDraft: (next: ResumeContent) => Promise<void>;
  onEntrySaved: () => Promise<void> | void;
}) {
  const mobile = useIsMobile();
  const suggest = useServerFn(suggestResumeEdits);
  const bullet = findBullet(content, target?.key);
  const [text, setText] = useState("");
  const [editingText, setEditingText] = useState(false);
  const [heading, setHeading] = useState("");
  const [editingHeading, setEditingHeading] = useState(false);
  const [suggestion, setSuggestion] = useState<{ text: string; why: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [entryEdit, setEntryEdit] = useState<{ entry: Entry; mode: "update" | "new" } | null>(null);

  useEffect(() => {
    setText(bullet?.text ?? "");
    setHeading(target ? content.heading_labels?.[target.heading] ?? target.heading : "");
    setEditingText(false); setEditingHeading(!target?.key); setSuggestion(null); setEntryEdit(null);
  }, [target?.key, target?.heading]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!target) return;
    let next = content;
    if (bullet && target.key && text.trim() !== bullet.text) next = applyBulletEdit(next, target.key, text);
    if (target.heading !== "Summary") next = setHeadingLabel(next, target.heading, heading);
    if (next === content) return onClose();
    setSaving(true);
    try { await onSaveDraft(next); toast.success("Saved as a new draft version."); onClose(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save the draft."); }
    finally { setSaving(false); }
  };

  const improve = async () => {
    if (!bullet || !target?.key) return;
    setThinking(true);
    try {
      const res = await suggest({ data: { resumeId, lines: [{ key: target.key, text, source_entry_ids: bullet.source_entry_ids }] } });
      const s = res.suggestions[0];
      if (!s) toast("This line already reads well for the role.");
      else setSuggestion({ text: s.text, why: s.why });
      if (!res.usedFit) toast("Tip: run the fit analysis in Job details for sharper suggestions.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't get a suggestion."); }
    finally { setThinking(false); }
  };

  const saveEntry = async (draft: Parameters<typeof CareerEntryForm>[0]["initial"]) => {
    if (!entryEdit) return;
    const { id: _id, created_at: _c, user_id: _u, sort_order: _s, ...fields } = draft as Entry;
    const { error } = entryEdit.mode === "update"
      ? await supabase.from("career_entries").update(fields).eq("id", entryEdit.entry.id)
      : await supabase.from("career_entries").insert({ ...fields, user_id: userId, sort_order: entryEdit.entry.sort_order + 1 });
    if (error) return void toast.error(error.message);
    toast.success(entryEdit.mode === "update" ? "Career entry updated." : "Saved as a new career entry.");
    setEntryEdit(null);
    await onEntrySaved();
  };

  return (
    <Sheet open={Boolean(target)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={mobile ? "bottom" : "right"} className="max-h-[92vh] w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Fine-tune this line</SheetTitle>
          <SheetDescription>Changes create a new draft of this CV. Your career entries stay as they are unless you edit one below.</SheetDescription>
        </SheetHeader>
        {target && <div className="space-y-6 pb-6 pt-4">
          {target.heading !== "Summary" && <div className="space-y-2">
            <Label htmlFor="line-heading">Section title</Label>
            {editingHeading ? <Input id="line-heading" value={heading} onChange={(e) => setHeading(e.target.value)} />
              : <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"><span className="font-medium">{heading}</span><Button size="icon" variant="ghost" aria-label="Edit section title" onClick={() => setEditingHeading(true)}><Pencil /></Button></div>}
          </div>}

          {bullet && <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="line-text">{target.key === "summary" ? "Summary" : "Bullet"}</Label>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditingText(true)} disabled={editingText}><Pencil /> Edit</Button>
                <Button size="sm" variant="outline" onClick={improve} disabled={thinking}>{thinking ? <Loader2 className="animate-spin" /> : <Sparkles className="text-gold" />} Improve with AI</Button>
              </div>
            </div>
            {editingText ? <Textarea id="line-text" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
              : <p className="rounded-lg border border-border px-3 py-2 text-sm">{text}</p>}
            <p className="text-xs text-muted-foreground">Leave it empty to remove this line from this CV.</p>
            {suggestion && <div className="space-y-2 rounded-lg border border-gold bg-gold-soft/40 p-3 beam">
              <div className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground"><Sparkles className="size-3.5 text-gold" /> Suggestion</div>
              <p className="text-sm">{suggestion.text}</p>
              {suggestion.why && <p className="text-xs text-muted-foreground">{suggestion.why}</p>}
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}><X /> Dismiss</Button>
                <Button size="sm" onClick={() => { setText(suggestion.text); setEditingText(true); setSuggestion(null); }}><Check /> Accept</Button>
              </div>
            </div>}
          </div>}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="animate-spin" />}Save draft</Button>
          </div>

          {bullet && <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-medium">Sources</h3>
            {bullet.source_entry_ids.map((id) => {
              const e = byId.get(id);
              if (!e) return <p key={id} className="text-sm text-destructive">Entry deleted</p>;
              return <div key={id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 text-sm"><div className="break-words font-medium">{e.title}</div><div className="text-muted-foreground">{[e.organisation, [e.period_start, e.period_end].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}</div></div>
                  {entryEdit?.entry.id !== e.id && <Button size="sm" variant="ghost" onClick={() => setEntryEdit({ entry: e, mode: "update" })}><Pencil /> Edit entry</Button>}
                </div>
                {entryEdit?.entry.id === e.id && <div className="space-y-3">
                  <div role="radiogroup" aria-label="How to save" className="flex flex-wrap gap-2">
                    {(["update", "new"] as const).map((m) => <Button key={m} size="sm" role="radio" aria-checked={entryEdit.mode === m} variant={entryEdit.mode === m ? "default" : "outline"} onClick={() => setEntryEdit({ ...entryEdit, mode: m })}>{m === "update" ? "Update existing entry" : "Save as new entry"}</Button>)}
                  </div>
                  <p className="text-xs text-muted-foreground">{entryEdit.mode === "update" ? "Changes this entry in Career, so future CVs and fit analyses use it." : "Adds a new entry in Career and keeps the original."}</p>
                  <CareerEntryForm key={entryEdit.mode} initial={e} saveLabel={entryEdit.mode === "update" ? "Update entry" : "Save new entry"} onSave={saveEntry} onCancel={() => setEntryEdit(null)} />
                </div>}
              </div>;
            })}
          </div>}
        </div>}
      </SheetContent>
    </Sheet>
  );
}
