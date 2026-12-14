import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookmarkPlus, FileDown, Loader2, Pencil, Sparkles, Trash2, ListFilter } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { generateCoverLetter, generateResume, saveResumeDraft } from "@/lib/ai.functions";
import { applyBulletEdit, applyHeaderOverrides, keyBullets, setFieldOverride, setHeaderOverride, setHeadingLabel, type EntryField, type HeaderField } from "@/lib/resume-edit";
import { InlineEdit } from "@/components/inline-edit";
import { suggestResumeEdits } from "@/lib/ai.functions";
import { Info } from "lucide-react";
import { ResumeLineEditor, type LineTarget } from "@/components/resume-line-editor";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CoverLetterPanel } from "@/components/cover-letter-panel";
import type { ResumeBullet, ResumeContent } from "@/lib/resume";
import { exportDocx, exportPdf } from "@/lib/export";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { JOB_STATUSES, statusLabel } from "@/components/status-chip";
import { ResumePreview } from "@/components/resume-preview";
import { RESUME_TEMPLATES, isResumeTemplate, resumeHeadline, type ResumeTemplate } from "@/lib/resume-layout";
import { filterResumeForEntries } from "@/lib/resume-selection";
import { groupCareerEntries } from "@/lib/career-groups";
import { Checkbox } from "@/components/ui/checkbox";
import { JobDossier } from "@/components/job-dossier";
import { JobBreakdown } from "@/components/job-breakdown";
import { JobFit } from "@/components/job-fit";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/jobs/$id")({
  head: () => ({
    meta: [
      { title: "Job details — Pathfinder" },
      { name: "description", content: "Job details, status, a tailored resume and cover letter backed by your career entries." },
      { property: "og:title", content: "Job details — Pathfinder" },
      { property: "og:description", content: "Job details and a tailored, source-backed resume." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { tab?: string; v?: string } => ({
    ...(typeof search["tab"] === "string" ? { tab: search["tab"] } : {}),
    ...(typeof search["v"] === "string" ? { v: search["v"] } : {}),
  }),
  component: JobDetail,
});

const TABS = ["details", "resume", "cover-letter", "notes"] as const;

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Entry = Database["public"]["Tables"]["career_entries"]["Row"];
type Resume = Database["public"]["Tables"]["resumes"]["Row"];
type Letter = Database["public"]["Tables"]["cover_letters"]["Row"];

function JobDetail() {
  const { id } = Route.useParams();
  const { tab: rawTab, v: versionParam } = Route.useSearch();
  const tab = (TABS as readonly string[]).includes(rawTab ?? "") ? rawTab! : "details";
  const { user } = useAuth();
  const navigate = useNavigate();
  const generate = useServerFn(generateResume);
  const [job, setJob] = useState<Job | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [resume, setResume] = useState<Resume | null>(null);
  const [versions, setVersions] = useState<Resume[]>([]);
  const [lineTarget, setLineTarget] = useState<LineTarget | null>(null);
  const [libraryName, setLibraryName] = useState("");
  const saveDraft = useServerFn(saveResumeDraft);
  const [busy, setBusy] = useState(false);
  const writeLetter = useServerFn(generateCoverLetter);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [letterBusy, setLetterBusy] = useState(false);
  const [withLetter, setWithLetter] = useState(true);
  const [template, setTemplate] = useState<ResumeTemplate>("classic");
  const [selectionOpen, setSelectionOpen] = useState(false);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [selectionReady, setSelectionReady] = useState(false);
  const selectionKey = `pathfinder-resume-exclusions:${user?.id ?? ""}:${id}`;

  useEffect(() => {
    setSelectionReady(false);
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(selectionKey) ?? "[]");
      setExcludedIds(Array.isArray(saved) ? saved.filter((value): value is string => typeof value === "string") : []);
    } catch { setExcludedIds([]); }
    setSelectionReady(true);
  }, [selectionKey]);

  const changeExcluded = (ids: string[]) => {
    setExcludedIds(ids);
    localStorage.setItem(selectionKey, JSON.stringify(ids));
  };
  const selectedIds = entries.filter((entry) => !excludedIds.includes(entry.id)).map((entry) => entry.id);

  useEffect(() => {
    const saved = localStorage.getItem(`pathfinder-resume-template:${id}`);
    setTemplate(isResumeTemplate(saved) ? saved : "classic");
  }, [id]);

  const selectTemplate = (value: string) => {
    if (!isResumeTemplate(value)) return;
    setTemplate(value);
    localStorage.setItem(`pathfinder-resume-template:${id}`, value);
  };

  useEffect(() => {
    Promise.all([
      supabase.from("jobs").select("*").eq("id", id).maybeSingle(),
      supabase.from("career_entries").select("*"),
      supabase.from("resumes").select("*").eq("job_id", id).order("version", { ascending: false }),
      supabase.from("cover_letters").select("*").eq("job_id", id).order("version", { ascending: false }).limit(1),
    ]).then(([j, e, r, c]) => {
      setLetter(c.data?.[0] ?? null);
      setJob(j.data);
      setEntries(e.data ?? []);
      const all = r.data ?? [];
      setVersions(all);
      setResume(all.find((x) => x.id === versionParam) ?? all[0] ?? null);
    });
  }, [id]);

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const reloadEntries = async () => { const { data } = await supabase.from("career_entries").select("*"); setEntries(data ?? []); };
  const pushVersion = (r: Resume) => { setVersions((v) => [r, ...v.filter((x) => x.id !== r.id)]); setResume(r); };

  if (!job) return <Loader2 className="mx-auto mt-24 animate-spin text-muted-foreground" />;

  const savedContent = resume ? keyBullets(resume.content_json as unknown as ResumeContent) : undefined;
  const content = savedContent ? filterResumeForEntries(savedContent, selectedIds) : undefined;
  const name = (user?.user_metadata?.["full_name"] as string | undefined) ?? (user?.email?.split("@")[0] ?? "").split(/[._-]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const baseHeader = { name, headline: resumeHeadline(job.title), contact: user?.email ?? null };
  const header = applyHeaderOverrides(baseHeader, savedContent);

  const setStatus = async (status: Job["status"]) => {
    setJob({ ...job, status });
    const { error } = await supabase.from("jobs").update({ status }).eq("id", job.id);
    if (error) toast.error(error.message);
  };

  const runLetter = async () => {
    setLetterBusy(true);
    try {
      const l = await writeLetter({ data: { jobId: job.id, selectedEntryIds: selectedIds, name } });
      setLetter(l);
      toast.success("Cover letter ready.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Cover letter failed");
    } finally {
      setLetterBusy(false);
    }
  };

  const run = async () => {
    if (withLetter) void runLetter();
    setBusy(true);
    try {
      const r = await generate({ data: { jobId: job.id, selectedEntryIds: selectedIds } });
      pushVersion(r);
      const removed = (r.content_json as unknown as ResumeContent).removed?.length ?? 0;
      toast.success(removed ? `Resume ready. ${removed} line(s) removed as unsupported.` : "Resume ready.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  };

  const onSaveDraft = async (next: ResumeContent) => {
    if (!resume) return;
    const r = await saveDraft({ data: { parentId: resume.id, content: next } });
    pushVersion(r);
  };

  const commitEdit = async (next: ResumeContent) => {
    try { await onSaveDraft(next); toast.success("Saved as a new draft version."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save the draft."); }
  };
  const editField = (key: string, value: string, original: string) => {
    if (!savedContent) return;
    if (key === "name" || key === "headline" || key === "contact") {
      const f = key as HeaderField;
      return void commitEdit(setHeaderOverride(savedContent, f, value, baseHeader[f] ?? ""));
    }
    const [entryId, field] = key.split(".");
    if (entryId && field) void commitEdit(setFieldOverride(savedContent, entryId, field as EntryField, value, original));
  };

  const saveToLibrary = async () => {
    if (!resume) return;
    const label = libraryName.trim() || `${job.company ?? job.title} – v${resume.version}`;
    const { data, error } = await supabase.from("resumes").update({ label, saved_at: new Date().toISOString(), template }).eq("id", resume.id).select().single();
    if (error) return void toast.error(error.message);
    pushVersion(data);
    setLibraryName("");
    toast.success("Saved to your CV library.");
  };

  const del = async () => {
    await supabase.from("jobs").delete().eq("id", job.id);
    navigate({ to: "/jobs" });
  };

  return (
    <TooltipProvider delayDuration={100}>
      <div className="space-y-8">
        <Link to="/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="size-4" /> Jobs
        </Link>

        <section className="space-y-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="break-words">{job.title}</h1>
              <p className="mt-1 text-muted-foreground">
                {[job.company, job.team, job.location, job.level].filter(Boolean).join(" · ")}
              </p>
              {job.source_url && (
                <a href={job.source_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm">View posting</a>
              )}
            </div>
            <div className="w-28 shrink-0 sm:w-40">
              <Select value={job.status} onValueChange={(v) => setStatus(v as Job["status"])}>
                <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {JOB_STATUSES.map((s) => (<SelectItem key={s} value={s}>{statusLabel(s)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={del}><Trash2 /> Delete job</Button>
          </div>
        </section>

        <Tabs value={tab} onValueChange={(v) => navigate({ to: "/jobs/$id", params: { id }, search: { tab: v }, replace: true })}>
          <TabsList className="h-auto min-h-9 w-full justify-start overflow-x-auto [&>button]:shrink-0">
            <TabsTrigger value="details">Job details</TabsTrigger>
            <TabsTrigger value="resume">Resume</TabsTrigger>
            <TabsTrigger value="cover-letter">Cover letter</TabsTrigger>
            <TabsTrigger value="notes">Notes & contacts</TabsTrigger>
          </TabsList>
          <TabsContent value="details" className="space-y-6 pt-6">
            <JobFit job={job} entries={entries} />
            <JobBreakdown job={job} onChange={setJob} />
          </TabsContent>
          <TabsContent value="resume" className="space-y-6 pt-6">
          <div className="flex flex-wrap gap-2">
            <Button onClick={run} disabled={busy || !selectionReady || selectedIds.length === 0}>
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {resume ? "Regenerate resume" : "Generate resume"}
            </Button>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={withLetter} onCheckedChange={(v) => setWithLetter(v === true)} disabled={busy} /> Also write a cover letter</label>
            <Button variant="outline" onClick={() => setSelectionOpen((open) => !open)} aria-expanded={selectionOpen} disabled={busy || !selectionReady}>
              <ListFilter /> Choose entries <span className="text-muted-foreground">{selectedIds.length}/{entries.length}</span>
            </Button>
          </div>
        {selectionOpen && (
          <section aria-label="Entries for this role" className="space-y-4 border-y border-border py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-medium">Entries for this role</h3>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => changeExcluded([])} disabled={busy}>Select all</Button>
                <Button variant="ghost" size="sm" onClick={() => changeExcluded(entries.map((entry) => entry.id))} disabled={busy}>Clear selection</Button>
              </div>
            </div>
            {groupCareerEntries(entries).map((group) => (
              <fieldset key={group.type} className="space-y-2">
                <legend className="mb-2 text-sm font-medium text-muted-foreground">{group.label}</legend>
                {group.entries.map((entry) => (
                  <label key={entry.id} className="flex cursor-pointer items-start gap-3 py-1">
                    <Checkbox className="mt-1 shrink-0" aria-label={`Include ${entry.title}`} checked={!excludedIds.includes(entry.id)} disabled={busy} onCheckedChange={(checked) => changeExcluded(checked === true ? excludedIds.filter((value) => value !== entry.id) : [...new Set([...excludedIds, entry.id])])} />
                    <span className="min-w-0 text-sm"><span className="block break-words font-medium">{entry.title}</span><span className="block text-muted-foreground">{[entry.organisation, [entry.period_start, entry.period_end].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}</span></span>
                  </label>
                ))}
              </fieldset>
            ))}
          </section>
        )}

          <section className="mx-auto w-full min-w-0 max-w-[850px] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Resume
              </h3>
              {versions.length > 0 && resume && (
                <Select value={resume.id} onValueChange={(v) => { const r = versions.find((x) => x.id === v); if (r) setResume(r); }}>
                  <SelectTrigger aria-label="Resume version" className="w-auto min-w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {versions.map((r) => <SelectItem key={r.id} value={r.id}>v{r.version}{r.edited ? " · edited draft" : " · generated"}{r.label ? ` · ${r.label}` : ""}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {content && (
                <div className="flex gap-1">
                  <Popover>
                    <PopoverTrigger asChild><Button size="sm" variant="ghost"><BookmarkPlus /> {resume?.saved_at ? "Saved" : "Save to library"}</Button></PopoverTrigger>
                    <PopoverContent className="w-72 space-y-2">
                      <Input aria-label="CV name" value={libraryName} onChange={(e) => setLibraryName(e.target.value)} placeholder={resume?.label ?? `${job.company ?? job.title} – v${resume?.version ?? 1}`} />
                      <Button size="sm" className="w-full" onClick={saveToLibrary}>Save to library</Button>
                    </PopoverContent>
                  </Popover>
                  <Button size="sm" variant="ghost" disabled={selectedIds.length === 0 || !selectionReady} onClick={() => exportPdf(content, header, job.title, template, entries).catch(() => toast.error("Couldn't export the PDF. Please try again."))}><FileDown /> PDF</Button>
                  <Button size="sm" variant="ghost" disabled={selectedIds.length === 0 || !selectionReady} onClick={() => exportDocx(content, header, job.title, template, entries).catch(() => toast.error("Couldn't export the Word document. Please try again."))}><FileDown /> DOCX</Button>
                </div>
              )}
            </div>
            <Select value={template} onValueChange={selectTemplate}>
              <SelectTrigger aria-label="Resume template"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(RESUME_TEMPLATES).map(([value, config]) => <SelectItem key={value} value={value}>{config.label}</SelectItem>)}
              </SelectContent>
            </Select>
            {!content ? (
              <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
                Generate a resume tailored to this job. Every line will point to one of your career entries.
              </div>
            ) : (
              <>
                <ResumePreview content={content} header={header} entries={entries} template={template} active={busy} editField={savedContent ? editField : undefined}
                  renderBullet={(bullet, plain, heading) => <SourcedLine bullet={bullet} byId={byId} plain={plain ?? false} resumeId={resume?.id}
                    onCommit={savedContent && bullet.key ? (text) => void commitEdit(applyBulletEdit(savedContent, bullet.key!, text)) : undefined}
                    onOpen={() => setLineTarget({ ...(bullet.key ? { key: bullet.key } : {}), heading: heading ?? "Experience" })} />}
                  renderHeading={(label, base) => base === "Summary" || !savedContent ? label : <InlineEdit value={label} label="Section title" onCommit={(next) => void commitEdit(setHeadingLabel(savedContent, base, next))} />} />
                <p className="text-xs text-muted-foreground">Click any text on the CV — titles, roles, companies, dates or lines — to edit it in place. Use ✨ to improve a line with AI, or ⓘ for its sources. Each change saves as a new draft version.</p>
                {user && resume && savedContent && <ResumeLineEditor target={lineTarget} onClose={() => setLineTarget(null)} content={savedContent} resumeId={resume.id} byId={byId} userId={user.id} onSaveDraft={onSaveDraft} onEntrySaved={reloadEntries} />}
                {content.removed?.length > 0 && (
                  <div className="space-y-1.5 border-t border-border pt-4">
                    {content.removed.map((r, i) => (
                      <p key={i} className="text-sm text-muted-foreground">
                        <span className="line-through">{r.text}</span>{" "}
                        <span className="text-destructive">— {r.reason}</span>
                      </p>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
          </TabsContent>
          <TabsContent value="cover-letter" className="pt-6">
            <CoverLetterPanel letter={letter} busy={letterBusy} disabled={!selectionReady || selectedIds.length === 0} onGenerate={runLetter} byId={byId} header={header} jobTitle={job.title} company={job.company} />
          </TabsContent>
          <TabsContent value="notes" className="pt-6">
            {user && <JobDossier job={job} userId={user.id} onChange={(patch) => setJob((j) => (j ? { ...j, ...patch } : j))} />}
          </TabsContent>
        </Tabs>
      </div>
    </TooltipProvider>
  );
}

function SourcedLine({ bullet, byId, plain, onOpen, onCommit, resumeId }: { bullet: ResumeBullet; byId: Map<string, Entry>; plain?: boolean; onOpen?: () => void; onCommit?: ((text: string) => void) | undefined; resumeId?: string | undefined }) {
  const Tag = plain ? "p" : "li";
  const suggest = useServerFn(suggestResumeEdits);
  const [thinking, setThinking] = useState(false);
  const [suggestion, setSuggestion] = useState<{ text: string; why: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [instruction, setInstruction] = useState("");
  const improve = async () => {
    if (!resumeId || !bullet.key) return;
    setThinking(true);
    try {
      const res = await suggest({ data: { resumeId, instruction, lines: [{ key: bullet.key, text: bullet.text, source_entry_ids: bullet.source_entry_ids }] } });
      const s = res.suggestions[0];
      if (!s) toast("This line already reads well for the role.");
      else { setSuggestion({ text: s.text, why: s.why }); setAsking(false); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't get a suggestion."); }
    finally { setThinking(false); }
  };
  return (
    <Tag className={`group/line relative text-sm ${plain ? "" : "list-inside list-disc"}`}>
      <InlineEdit value={bullet.text} label="Resume line" multiline onCommit={onCommit} />
      {bullet.edited && <span className="ml-1.5 rounded-full bg-gold-soft px-1.5 align-middle text-[10px] uppercase tracking-wide text-gold-foreground">edited</span>}
      <span className="ml-1 inline-flex gap-0.5 align-middle opacity-0 transition-opacity group-hover/line:opacity-100 group-focus-within/line:opacity-100">
        {onCommit && <button type="button" aria-label="Improve with AI" onClick={() => setAsking((a) => !a)} className="rounded p-0.5 text-gold-foreground hover:bg-gold-soft"><Sparkles className="size-3.5" /></button>}
        <Tooltip>
          <TooltipTrigger asChild><button type="button" aria-label="Line details and sources" onClick={onOpen} className="rounded p-0.5 text-muted-foreground hover:bg-gold-soft"><Info className="size-3.5" /></button></TooltipTrigger>
          <TooltipContent side="left" className="max-w-xs space-y-1.5 border border-border bg-background p-3 text-foreground">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Source</div>
            {bullet.source_entry_ids.map((id) => {
              const e = byId.get(id);
              return e ? (
                <div key={id} className="text-xs">
                  <span className="font-medium">{e.title}</span>
                  {e.organisation && <span className="text-muted-foreground"> · {e.organisation}</span>}
                  {e.metric && <span className="text-gold-foreground"> · {e.metric}</span>}
                </div>
              ) : <div key={id} className="text-xs text-destructive">Entry deleted</div>;
            })}
          </TooltipContent>
        </Tooltip>
      </span>
      {asking && !suggestion && (
        <span className="mt-1.5 block rounded-lg border border-border bg-background p-2.5">
          <span className="mb-1.5 flex items-center gap-1 text-xs text-muted-foreground"><Sparkles className="size-3 text-gold-foreground" /> What should change? Tone, focus, length…</span>
          <textarea autoFocus aria-label="Instruction for AI" value={instruction} onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void improve(); } if (e.key === "Escape") setAsking(false); }}
            placeholder="e.g. Make it more confident and highlight client results" rows={2}
            className="w-full resize-none rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm outline-hidden focus:ring-1 focus:ring-primary/40" />
          <span className="mt-2 flex gap-1.5">
            <Button size="sm" onClick={improve} disabled={thinking}>{thinking ? <Loader2 className="animate-spin" /> : <Sparkles />} Suggest</Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
          </span>
          <span className="mt-1.5 block text-[11px] text-muted-foreground">Leave empty for a suggestion based on the job and your fit analysis. Only facts from your career entries are used.</span>
        </span>
      )}
      {suggestion && (
        <span className="mt-1.5 block rounded-lg border border-border bg-background p-2.5 not-italic">
          <span className="block text-sm">{suggestion.text}</span>
          {suggestion.why && <span className="mt-1 block text-xs text-muted-foreground">{suggestion.why}</span>}
          <span className="mt-2 flex gap-1.5">
            <Button size="sm" onClick={() => { onCommit?.(suggestion.text); setSuggestion(null); }}>Accept</Button>
            <Button size="sm" variant="ghost" onClick={() => { setSuggestion(null); setAsking(true); }}>Try again</Button>
            <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}>Dismiss</Button>
          </span>
        </span>
      )}
    </Tag>
  );
}
