import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { parseCv, type ProposedEntry } from "@/lib/ai.functions";
import { readCvFile } from "@/lib/read-file";
import { CvFileDrop } from "@/components/cv-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/tag-input";
import { CAREER_TYPE_LABELS, groupCareerEntries, sortCareerEntries } from "@/lib/career-groups";
import { separateCareerLocation } from "@/lib/career-location";

type Entry = Database["public"]["Tables"]["career_entries"]["Row"];
type EntryType = Database["public"]["Enums"]["career_entry_type"];
const TYPES: EntryType[] = ["role", "achievement", "education", "skill", "tool", "certification"];

const blank = (): ProposedEntry => ({
  type: "role",
  title: "",
  organisation: null,
  city: null,
  country: null,
  period_start: null,
  period_end: null,
  description: null,
  metric: null,
  tags: [],
});

function EntryForm({
  initial,
  onSave,
  onCancel,
  saveLabel = "Save",
}: {
  initial: ProposedEntry;
  onSave: (e: ProposedEntry) => Promise<void> | void;
  onCancel: () => void;
  saveLabel?: string;
}) {
  const [e, setE] = useState<ProposedEntry>(initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ProposedEntry>(k: K, v: ProposedEntry[K]) => setE((p) => ({ ...p, [k]: v }));
  const nul = (v: string) => (v.trim() ? v : null);
  return (
    <form
      className="space-y-3 rounded-xl border border-border p-4 beam"
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!e.title.trim()) {
          toast.error("Give the entry a title.");
          return;
        }
        setBusy(true);
        try {
          await onSave(separateCareerLocation(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label>Type</Label>
          <Select value={e.type} onValueChange={(v) => set("type", v as EntryType)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label>Title</Label>
          <Input value={e.title} onChange={(v) => set("title", v.target.value)} placeholder="Senior product designer" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label>Organisation</Label>
          <Input value={e.organisation ?? ""} onChange={(v) => set("organisation", nul(v.target.value))} />
        </div>
        <div className="space-y-1.5">
          <Label>From</Label>
          <Input value={e.period_start ?? ""} onChange={(v) => set("period_start", nul(v.target.value))} placeholder="2021" />
        </div>
        <div className="space-y-1.5">
          <Label>To</Label>
          <Input value={e.period_end ?? ""} onChange={(v) => set("period_end", nul(v.target.value))} placeholder="Present" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Description</Label>
        <Textarea rows={2} value={e.description ?? ""} onChange={(v) => set("description", nul(v.target.value))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="entry-city">City</Label>
          <Input id="entry-city" value={e.city ?? ""} onChange={(v) => set("city", nul(v.target.value))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="entry-country">Country</Label>
          <Input id="entry-country" value={e.country ?? ""} onChange={(v) => set("country", nul(v.target.value))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Metric</Label>
          <Input value={e.metric ?? ""} onChange={(v) => set("metric", nul(v.target.value))} placeholder="+18% conversion" />
        </div>
        <div className="space-y-1.5">
          <Label>Tags</Label>
          <TagInput value={e.tags} onChange={(t) => set("tags", t)} />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {saveLabel}
        </Button>
      </div>
    </form>
  );
}

export function CareerEditor({ initialProposals = [] }: { initialProposals?: ProposedEntry[] }) {
  const { user } = useAuth();
  const parse = useServerFn(parseCv);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [paste, setPaste] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [proposals, setProposals] = useState<ProposedEntry[]>(() => sortCareerEntries(initialProposals));

  const load = async () => {
    const { data } = await supabase.from("career_entries").select("*").order("sort_order").order("created_at");
    setEntries(data ?? []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const insert = async (e: ProposedEntry) => {
    if (!user) return;
    const sort_order = (entries.at(-1)?.sort_order ?? 0) + 1;
    const { error } = await supabase.from("career_entries").insert({ ...e, user_id: user.id, sort_order });
    if (error) {
      toast.error(error.message);
      throw error;
    }
    await load();
  };

  const update = async (id: string, e: ProposedEntry) => {
    const { error } = await supabase.from("career_entries").update(e).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setEditing(null);
    await load();
  };

  const remove = async (id: string) => {
    await supabase.from("career_entries").delete().eq("id", id);
    await load();
  };

  const runParse = async () => {
    setParsing(true);
    try {
      const text = file ? await readCvFile(file) : paste;
      if (text.trim().length < 20) throw new Error("We couldn't find text in that file. Try pasting it instead.");
      const res = await parse({ data: { text } });
      setProposals(sortCareerEntries(res.entries));
      setImportOpen(false);
      setPaste("");
      setFile(null);
      if (!res.entries.length) toast("No entries found in that CV.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read that CV.");
    } finally {
      setParsing(false);
    }
  };

  const current = proposals[0];

  const confirmAll = async () => {
    if (!user) return;
    const base = entries.at(-1)?.sort_order ?? 0;
    const rows = proposals
      .filter((p) => p.title.trim())
      .map((p, i) => ({ ...separateCareerLocation(p), user_id: user.id, sort_order: base + i + 1 }));
    const { error } = await supabase.from("career_entries").insert(rows);
    if (error) return void toast.error(error.message);
    setProposals([]);
    await load();
  };

  return (
    <div className="space-y-6">
      {current && (
        <div className="space-y-3 rounded-xl border border-gold bg-gold-soft/40 p-4 beam">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{CAREER_TYPE_LABELS[current.type]} · Confirm proposed entry</span>
            <span className="text-muted-foreground">{proposals.length} left</span>
          </div>
          <div className="space-y-3 border-b border-gold pb-3">
            {groupCareerEntries(proposals).map((group) => (
              <section key={group.type} aria-label={`Proposed ${group.label.toLowerCase()}`}>
                <h3 className="text-sm font-medium">{group.label} <span className="text-muted-foreground">({group.entries.length})</span></h3>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  {group.entries.map((entry, index) => <li key={`${index}-${entry.title}`} className="break-words">{entry.title}</li>)}
                </ul>
              </section>
            ))}
          </div>
          <EntryForm
            key={`${proposals.length}-${current.title}`}
            initial={current}
            saveLabel="Confirm and save"
            onSave={async (e) => {
              await insert(e);
              setProposals((p) => p.slice(1));
            }}
            onCancel={() => setProposals((p) => p.slice(1))}
          />
          <div className="flex justify-between">
            <Button variant="ghost" size="sm" onClick={() => setProposals((p) => p.slice(1))}>
              <X /> Skip
            </Button>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setProposals([])}>Discard all</Button>
              {proposals.length > 1 && (
                <Button variant="outline" size="sm" onClick={confirmAll}>
                  <Check /> Confirm all {proposals.length}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <Loader2 className="mx-auto animate-spin text-muted-foreground" />
      ) : entries.length === 0 && editing !== "new" ? (
        <p className="py-6 text-center text-muted-foreground">No entries yet. Add one or upload your CV.</p>
      ) : (
        <div className="space-y-6">
          {groupCareerEntries(entries).map((group) => (
            <section key={group.type} aria-label={group.label} className="space-y-2">
              <h2 className="text-lg font-medium">{group.label} <span className="text-sm font-normal text-muted-foreground">({group.entries.length})</span></h2>
              <ul className="divide-y divide-border">
          {group.entries.map((e) =>
            editing === e.id ? (
              <li key={e.id} className="p-2">
                <EntryForm initial={e} onSave={async (v) => {
                  await update(e.id, v);
                }} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={e.id} className="group flex items-start justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-wide text-muted-foreground">{e.type}</span>
                    {e.metric && <span className="rounded-full bg-gold-soft px-2 text-xs text-gold-foreground">{e.metric}</span>}
                  </div>
                  <div className="break-words font-medium">{e.title}</div>
                  <div className="text-sm text-muted-foreground">
                    {[e.organisation, [e.city, e.country].filter(Boolean).join(", "), [e.period_start, e.period_end].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}
                  </div>
                  {e.description && <p className="mt-1 text-sm">{e.description}</p>}
                </div>
                <div className="flex shrink-0 gap-1 opacity-60 group-hover:opacity-100">
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setEditing(e.id)}><Pencil /></Button>
                  <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove(e.id)}><Trash2 /></Button>
                </div>
              </li>
            ),
          )}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing === "new" && (
        <EntryForm
          initial={blank()}
          onSave={async (e) => {
            await insert(e);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      {importOpen ? (
        <div className="space-y-3">
          <CvFileDrop file={file} onFile={(f) => { setFile(f); if (f) setPaste(""); }} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or paste the text <span className="h-px flex-1 bg-border" />
          </div>
          <Textarea rows={10} value={paste} onChange={(e) => { setPaste(e.target.value); setFile(null); }} placeholder="Paste your current CV text here" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setImportOpen(false); setFile(null); }}>Cancel</Button>
            <Button onClick={runParse} disabled={parsing || (!file && !paste.trim())}>
              {parsing ? <Loader2 className="animate-spin" /> : <Check />}
              {parsing ? "Reading your CV…" : "Propose entries"}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">You'll confirm each entry before anything is saved.</p>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditing("new")} disabled={editing === "new"}><Plus /> Add entry</Button>
          <Button
            variant="ghost"
            onClick={() => setImportOpen(true)}
            disabled={proposals.length > 0}
            title={proposals.length > 0 ? "Confirm or discard the entries you're checking first" : undefined}
          >
            Upload or paste CV
          </Button>
        </div>
      )}
    </div>
  );
}
