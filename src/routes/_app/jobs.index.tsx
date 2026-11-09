import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { extractJob, type ExtractedJob } from "@/lib/ai.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusChip } from "@/components/status-chip";
import { TagInput } from "@/components/tag-input";

export const Route = createFileRoute("/_app/jobs/")({
  head: () => ({
    meta: [
      { title: "Jobs — Pathfinder" },
      { name: "description", content: "Your saved jobs and where each application stands." },
      { property: "og:title", content: "Jobs — Pathfinder" },
      { property: "og:description", content: "Your saved jobs and where each application stands." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JobsPage,
});

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Draft = ExtractedJob & { source_url: string | null };

function JobsPage() {
  const { user } = useAuth();
  const extract = useServerFn(extractJob);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const load = () =>
    supabase.from("jobs").select("*").order("created_at", { ascending: false }).then(({ data }) => setJobs(data ?? []));
  useEffect(() => {
    load();
  }, []);

  const close = () => {
    setOpen(false);
    setDraft(null);
    setUrl("");
    setText("");
  };

  const runExtract = async () => {
    setBusy(true);
    try {
      setDraft(await extract({ data: { url, text } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read that job");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft || !user) return;
    if (!draft.title.trim()) {
      toast.error("The job needs a title.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("jobs").insert({ ...draft, requirements: [...draft.must_haves, ...draft.nice_to_haves], deadline: null, user_id: user.id });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    close();
    load();
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <h1>Jobs</h1>
        <Button onClick={() => setOpen(true)}><Plus /> Add a job</Button>
      </div>

      {jobs === null ? (
        <Loader2 className="mx-auto animate-spin text-muted-foreground" />
      ) : jobs.length === 0 ? (
        <div className="rounded-xl bg-secondary px-6 py-16 text-center">
          <p className="text-muted-foreground">No jobs yet. Paste a link or a job description to start.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border beam">
          {jobs.map((j) => (
            <li key={j.id}>
              <Link to="/jobs/$id" params={{ id: j.id }} className="flex items-center justify-between gap-4 px-5 py-4 text-foreground no-underline hover:bg-secondary">
                <div className="min-w-0">
                  <div className="truncate font-medium">{j.title}</div>
                  <div className="truncate text-sm text-muted-foreground">{[j.company, j.location].filter(Boolean).join(" · ")}</div>
                </div>
                <StatusChip status={j.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent className="beam !fixed max-h-[90vh] overflow-hidden p-0 sm:max-w-xl">
          <div className="max-h-[90vh] space-y-4 overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle>{draft ? "Check the details" : "Add a job"}</DialogTitle>
          </DialogHeader>
          {!draft ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="job-url">Job link</Label>
                <Input id="job-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://company.com/careers/role" />
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="job-text">Job description</Label>
                <Textarea id="job-text" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the full job text" />
                <p className="text-xs text-muted-foreground">If you add both, we read the text and keep the link as the source.</p>
              </div>
              <div className="flex justify-end">
                <Button onClick={runExtract} disabled={busy || (!url.trim() && !text.trim())}>
                  {busy && <Loader2 className="animate-spin" />} Read job
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Title</Label><Input value={draft.title} onChange={(e) => set("title", e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Company</Label><Input value={draft.company ?? ""} onChange={(e) => set("company", e.target.value || null)} /></div>
                <div className="space-y-1.5"><Label>Team</Label><Input value={draft.team ?? ""} onChange={(e) => set("team", e.target.value || null)} /></div>
                <div className="space-y-1.5"><Label>Level</Label><Input value={draft.level ?? ""} onChange={(e) => set("level", e.target.value || null)} /></div>
              </div>
              <div className="space-y-1.5"><Label>Location</Label><Input value={draft.location ?? ""} onChange={(e) => set("location", e.target.value || null)} /></div>
              <div className="space-y-1.5"><Label>Must-haves</Label><TagInput value={draft.must_haves} onChange={(v) => set("must_haves", v)} /></div>
              <div className="space-y-1.5"><Label>Nice-to-haves</Label><TagInput value={draft.nice_to_haves} onChange={(v) => set("nice_to_haves", v)} /></div>
              <p className="text-xs text-muted-foreground">Responsibilities, skills, salary and company details are saved too — review them on the job's Details tab.</p>
              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={() => setDraft(null)}>Back</Button>
                <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Save job</Button>
              </div>
            </div>
          )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
