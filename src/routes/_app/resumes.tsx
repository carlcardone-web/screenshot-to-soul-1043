import { applyHeaderOverrides } from "@/lib/resume-edit";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { FileDown, FolderPlus, Folder, Loader2, Pencil, Trash2, X, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import type { ResumeContent } from "@/lib/resume";
import { exportDocx, exportPdf } from "@/lib/export";
import { isResumeTemplate, resumeHeadline, RESUME_TEMPLATES } from "@/lib/resume-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_app/resumes")({
  head: () => ({
    meta: [
      { title: "Saved CVs — Pathfinder" },
      { name: "description", content: "Your library of saved, job-tailored CV versions, organised in your own folders." },
      { property: "og:title", content: "Saved CVs — Pathfinder" },
      { property: "og:description", content: "Saved, job-tailored CV versions in your own folders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResumesPage,
});

type Folder = Database["public"]["Tables"]["resume_folders"]["Row"];
type Saved = Database["public"]["Tables"]["resumes"]["Row"] & { jobs: { title: string; company: string | null } | null };
type Entry = Database["public"]["Tables"]["career_entries"]["Row"];
const UNFILED = "unfiled";

function ResumesPage() {
  const { user } = useAuth();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [items, setItems] = useState<Saved[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<string>("all");
  const [newFolder, setNewFolder] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const load = async () => {
    const [f, r, e] = await Promise.all([
      supabase.from("resume_folders").select("*").order("created_at"),
      supabase.from("resumes").select("*, jobs(title, company)").not("saved_at", "is", null).order("saved_at", { ascending: false }),
      supabase.from("career_entries").select("*"),
    ]);
    setFolders(f.data ?? []);
    setItems((r.data as Saved[] | null) ?? []);
    setEntries(e.data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => items.filter((i) => active === "all" || (active === UNFILED ? !i.folder_id : i.folder_id === active)), [items, active]);
  const name = (user?.user_metadata?.["full_name"] as string | undefined) ?? (user?.email?.split("@")[0] ?? "").split(/[._-]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  const addFolder = async () => {
    if (!user || !newFolder.trim()) return;
    const { error } = await supabase.from("resume_folders").insert({ name: newFolder.trim(), user_id: user.id });
    if (error) return void toast.error(error.message);
    setNewFolder(""); await load();
  };
  const renameFolder = async () => {
    if (!renaming?.name.trim()) return;
    await supabase.from("resume_folders").update({ name: renaming.name.trim() }).eq("id", renaming.id);
    setRenaming(null); await load();
  };
  const deleteFolder = async (id: string) => {
    await supabase.from("resume_folders").delete().eq("id", id);
    if (active === id) setActive("all");
    await load();
  };
  const move = async (id: string, folder: string) => {
    await supabase.from("resumes").update({ folder_id: folder === UNFILED ? null : folder }).eq("id", id);
    await load();
  };
  const unsave = async (id: string) => {
    await supabase.from("resumes").update({ saved_at: null, folder_id: null }).eq("id", id);
    await load();
  };
  const download = (r: Saved, kind: "pdf" | "docx") => {
    const title = r.jobs?.title ?? "Resume";
    const template = isResumeTemplate(r.template) ? r.template : "classic";
    const content = r.content_json as unknown as ResumeContent;
    const header = applyHeaderOverrides({ name, headline: resumeHeadline(title), contact: user?.email ?? null }, content);
    (kind === "pdf" ? exportPdf : exportDocx)(content, header, title, template, entries).catch(() => toast.error("Couldn't download. Please try again."));
  };

  const folderButton = (id: string, label: string) => (
    <button type="button" onClick={() => setActive(id)} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${active === id ? "bg-secondary font-medium" : "text-muted-foreground hover:bg-secondary"}`}>
      <Folder className="size-4 shrink-0" /> <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1>Saved CVs</h1>
        <p className="mt-2 text-muted-foreground">Every CV you saved for a job. Open one to keep fine-tuning it.</p>
      </div>
      {loading ? <Loader2 className="mx-auto animate-spin text-muted-foreground" /> : (
        <div className="grid gap-8 md:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="space-y-1" aria-label="Folders">
            {folderButton("all", `All (${items.length})`)}
            {folderButton(UNFILED, "Not in a folder")}
            {folders.map((f) => renaming?.id === f.id ? (
              <div key={f.id} className="flex items-center gap-1">
                <Input aria-label="Folder name" value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && renameFolder()} />
                <Button size="icon" variant="ghost" aria-label="Save name" onClick={renameFolder}><Check /></Button>
                <Button size="icon" variant="ghost" aria-label="Cancel" onClick={() => setRenaming(null)}><X /></Button>
              </div>
            ) : (
              <div key={f.id} className="group flex items-center">
                {folderButton(f.id, f.name)}
                <Button size="icon" variant="ghost" className="opacity-0 group-hover:opacity-100" aria-label={`Rename ${f.name}`} onClick={() => setRenaming({ id: f.id, name: f.name })}><Pencil /></Button>
                <Button size="icon" variant="ghost" className="opacity-0 group-hover:opacity-100" aria-label={`Delete ${f.name}`} onClick={() => deleteFolder(f.id)}><Trash2 /></Button>
              </div>
            ))}
            <div className="flex items-center gap-1 pt-3">
              <Input aria-label="New folder" placeholder="New folder" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addFolder()} />
              <Button size="icon" variant="outline" aria-label="Create folder" onClick={addFolder} disabled={!newFolder.trim()}><FolderPlus /></Button>
            </div>
          </aside>
          <section className="min-w-0">
            {shown.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">No saved CVs here yet. Use "Save to library" on a job's Resume tab.</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border beam">
                {shown.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="break-words font-medium">{r.label ?? `${r.jobs?.company ?? r.jobs?.title ?? "CV"} – v${r.version}`}</div>
                      <div className="text-sm text-muted-foreground">{[r.jobs?.title, r.jobs?.company, `v${r.version}${r.edited ? " · edited" : ""}`, isResumeTemplate(r.template) ? RESUME_TEMPLATES[r.template].label : null, r.saved_at ? new Date(r.saved_at).toLocaleDateString() : null].filter(Boolean).join(" · ")}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <Select value={r.folder_id ?? UNFILED} onValueChange={(v) => move(r.id, v)}>
                        <SelectTrigger aria-label="Folder" className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={UNFILED}>Not in a folder</SelectItem>
                          {folders.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="ghost" asChild><Link to="/jobs/$id" params={{ id: r.job_id }} search={{ tab: "resume", v: r.id }}><Pencil /> Edit</Link></Button>
                      <Button size="sm" variant="ghost" onClick={() => download(r, "pdf")}><FileDown /> PDF</Button>
                      <Button size="sm" variant="ghost" onClick={() => download(r, "docx")}><FileDown /> DOCX</Button>
                      <Button size="icon" variant="ghost" aria-label="Remove from library" onClick={() => unsave(r.id)}><Trash2 /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
