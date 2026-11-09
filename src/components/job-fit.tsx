import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { analyzeFit } from "@/lib/ai.functions";
import { fitHashInputs, type FitContent, type FitStatus, type LogisticsRow } from "@/lib/fit";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Entry = Database["public"]["Tables"]["career_entries"]["Row"];
type Prefs = Database["public"]["Tables"]["user_preferences"]["Row"];
type Fit = Database["public"]["Tables"]["fit_analyses"]["Row"];

const STATUS: Record<FitStatus, { label: string; cls: string }> = {
  demonstrated: { label: "Demonstrated", cls: "border-primary/40 text-primary" },
  transferable: { label: "Transferable", cls: "border-gold text-gold-foreground" },
  not_found: { label: "Not found in your entries", cls: "border-border text-muted-foreground" },
  motivation: { label: "Motivation & personality", cls: "border-border text-foreground" },
};
const LOGI: Record<LogisticsRow["result"], string> = { match: "Matches", conflict: "Conflict", not_stated: "Not stated" };

export function JobFit({ job, entries }: { job: Job; entries: Entry[] }) {
  const analyze = useServerFn(analyzeFit);
  const [fit, setFit] = useState<Fit | null>(null);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  useEffect(() => {
    Promise.all([
      supabase.from("fit_analyses").select("*").eq("job_id", job.id).maybeSingle(),
      supabase.from("user_preferences").select("*").maybeSingle(),
    ]).then(([f, p]) => { setFit(f.data); setPrefs(p.data); setLoaded(true); });
  }, [job.id]);

  if (!loaded) return null;
  const content = fit?.content_json as unknown as FitContent | undefined;
  const stale = fit && fit.inputs_hash !== fitHashInputs(job, entries, prefs);

  const run = async () => {
    setBusy(true);
    try { setFit(await analyze({ data: { jobId: job.id } })); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Fit check failed"); }
    finally { setBusy(false); }
  };

  const count = (kind: "must" | "nice") => {
    const rs = content?.requirements.filter((r) => r.kind === kind && r.status !== "motivation") ?? [];
    if (!rs.length) return null;
    const n = (s: FitStatus) => rs.filter((r) => r.status === s).length;
    return `${kind === "must" ? "Must-haves" : "Nice-to-haves"}: ${n("demonstrated")} demonstrated, ${n("transferable")} transferable, ${n("not_found")} not found`;
  };

  const sources = (ids: string[]) => (
    <span className="ml-1 inline-flex flex-wrap gap-1">
      {ids.map((id) => {
        const e = byId.get(id);
        return (
          <Tooltip key={id}>
            <TooltipTrigger asChild><span className="cursor-default rounded border border-border px-1.5 text-xs text-muted-foreground hover:bg-gold-soft">{e?.title ?? "Deleted entry"}</span></TooltipTrigger>
            <TooltipContent className="max-w-xs border border-border bg-background p-3 text-xs text-foreground">
              {e ? <><div className="font-medium">{e.title}</div>{e.organisation && <div className="text-muted-foreground">{e.organisation}</div>}{e.metric && <div>{e.metric}</div>}</> : "This entry was deleted."}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </span>
  );

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
    <section aria-label="Fit analysis" className={`space-y-5 rounded-xl border border-border bg-background p-5 transition-colors beam ${busy ? "beam-active" : ""}`} aria-busy={busy}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-medium">Fit analysis</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {fit ? <>Last checked {new Date(fit.created_at).toLocaleDateString()}{stale && <span className="text-gold-foreground"> · out of date</span>}</> : "Compares this job with your career entries and preferences. No scores, only evidence."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        <Button className="shrink-0" size="sm" variant={fit ? "outline" : "default"} onClick={run} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : fit ? <RefreshCw /> : <Sparkles />}{fit ? "Re-run" : "Run fit check"}
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={open ? "Collapse fit analysis" : "Expand fit analysis"}>
                <ChevronDown className={`size-4 text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
              </Button>
            </CollapsibleTrigger>
          </TooltipTrigger>
          <TooltipContent>{open ? "Collapse fit analysis" : "Expand fit analysis"}</TooltipContent>
        </Tooltip>
        </div>
      </div>

      {content && (
        <CollapsibleContent className="space-y-5">
          <div className="space-y-3">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Requirements check</h3>
            {[count("must"), count("nice")].filter(Boolean).map((c) => <p key={c} className="text-sm text-muted-foreground">{c}</p>)}
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {(["demonstrated", "transferable", "not_found", "motivation"] as const).map((s) => {
                const rs = content.requirements.filter((r) => r.status === s).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "must" ? -1 : 1));
                if (!rs.length) return null;
                return (
                  <div key={s} className={`min-w-0 break-words rounded-lg border p-4 sm:p-5 beam ${STATUS[s].cls.split(" ")[0]}`}>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h4 className={`text-sm font-medium ${STATUS[s].cls.split(" ")[1]}`}>{STATUS[s].label}</h4>
                      <span className="text-xs text-muted-foreground">{rs.length}</span>
                    </div>
                    <ul className="divide-y divide-border">
                      {rs.map((r, i) => (
                        <li key={i} className="space-y-1 py-2.5 text-sm first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-medium">{r.requirement}</span>
                            {r.kind === "nice" && <span className="text-xs text-muted-foreground">Nice-to-have</span>}
                          </div>
                          {r.note && <p className="text-muted-foreground">{r.note}</p>}
                          {r.source_entry_ids.length > 0 && <div className="-ml-1">{sources(r.source_entry_ids)}</div>}
                          {s === "not_found" && content.gaps.find((g) => g.requirement === r.requirement) && <p className="text-muted-foreground"><span className="text-foreground">How to frame it:</span> {content.gaps.find((g) => g.requirement === r.requirement)!.framing}</p>}
                          {s === "not_found" && <Link to="/career" className="text-xs">Add career entry</Link>}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Practical fit</h3>
            <div className="divide-y divide-border rounded-lg border border-border text-sm beam">
              {content.logistics.map((l) => (
                <div key={l.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 break-words p-3 sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)_6rem] [&>span]:min-w-0">
                  <span className="font-medium">{l.label}</span>
                  <span className={`sm:order-last ${l.result === "conflict" ? "text-destructive" : l.result === "match" ? "text-primary" : "text-muted-foreground"}`}>{LOGI[l.result]}</span>
                  <span className="text-muted-foreground">Job: {l.posting ?? "not stated"}</span>
                  <span className="text-muted-foreground">You: {l.yours ?? "not stated"}</span>
                </div>
              ))}
            </div>
            {!prefs && <p className="text-xs text-muted-foreground">Fill in <Link to="/career">your preferences</Link> to compare.</p>}
          </div>

          {content.angles.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Angles to use</h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm">
                {content.angles.map((a, i) => <li key={i}>{a.text}{sources(a.source_entry_ids)}</li>)}
              </ul>
            </div>
          )}
        </CollapsibleContent>
      )}
    </section>
    </Collapsible>
  );
}
