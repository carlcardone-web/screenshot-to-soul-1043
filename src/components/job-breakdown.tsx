import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { reextractJob } from "@/lib/ai.functions";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

function Section({ title, children, defaultOpen = true, empty }: { title: string; children: React.ReactNode; defaultOpen?: boolean; empty?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl border border-border beam">
      <CollapsibleTrigger className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="text-sm font-medium">{title}</span>
        <ChevronDown className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-4 pb-4 text-sm">
        {empty ? <p className="text-muted-foreground">Not stated in the posting.</p> : children}
      </CollapsibleContent>
    </Collapsible>
  );
}

function List({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-1 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
}

export function JobBreakdown({ job, onChange }: { job: Job; onChange: (job: Job) => void }) {
  const reread = useServerFn(reextractJob);
  const [busy, setBusy] = useState(false);
  const isLegacy = !job.responsibilities.length && !job.skills.length && !job.company_about;

  const run = async () => {
    setBusy(true);
    try { onChange(await reread({ data: { jobId: job.id } })); toast.success("Posting re-read."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't re-read the posting"); }
    finally { setBusy(false); }
  };

  const glance: [string, string | null][] = [
    ["Company", job.company], ["Team", job.team], ["Level", job.level], ["Location", job.location],
    ["Work style", job.work_style], ["Employment", job.employment_type], ["Salary", job.salary_range], ["Apply by", job.posting_deadline],
  ];
  const shownGlance = glance.filter(([, v]) => v);

  return (
    <div className="grid min-w-0 items-start gap-4 break-words lg:grid-cols-2 [&>*]:min-w-0">
      {isLegacy && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-secondary px-4 py-3 text-sm lg:col-span-2">
          <span className="text-muted-foreground">This job was saved before the detailed breakdown existed.</span>
          <Button size="sm" variant="outline" onClick={run} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Re-read posting</Button>
        </div>
      )}
      <Section title="Role at a glance" empty={!shownGlance.length}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {shownGlance.map(([k, v]) => (
            <div key={k} className="min-w-0"><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </Section>
      <Section title="What you'll do" empty={!job.responsibilities.length}><List items={job.responsibilities} /></Section>
      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
        <Section title="Must-haves" empty={!job.must_haves.length}><List items={job.must_haves} /></Section>
        <Section title="Nice-to-haves" empty={!job.nice_to_haves.length}><List items={job.nice_to_haves} /></Section>
      </div>
      <Section title="Skills & tools" empty={!job.skills.length}>
        <div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <span key={s} className="rounded-md bg-secondary px-2 py-0.5">{s}</span>)}</div>
      </Section>
      <Section title="About the company" defaultOpen={false} empty={!job.company_about && !job.company_values.length && !job.benefits.length}>
        <div className="space-y-3">
          {job.company_about && <p>{job.company_about}</p>}
          {job.company_values.length > 0 && <div><div className="mb-1 text-xs text-muted-foreground">Values</div><List items={job.company_values} /></div>}
          {job.benefits.length > 0 && <div><div className="mb-1 text-xs text-muted-foreground">Benefits</div><List items={job.benefits} /></div>}
        </div>
      </Section>
      <Section title="How to apply" defaultOpen={false} empty={!job.apply_steps}><p className="whitespace-pre-line">{job.apply_steps}</p></Section>
      {job.description_text && (
        <Section title="Full description" defaultOpen={false}><p className="whitespace-pre-line text-muted-foreground">{job.description_text}</p></Section>
      )}
      {!isLegacy && (
        <div className="flex justify-end"><Button size="sm" variant="ghost" onClick={run} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Re-read posting</Button></div>
      )}
    </div>
  );
}
