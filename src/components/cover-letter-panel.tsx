import { FileDown, Loader2, Sparkles } from "lucide-react";
import { exportLetterDocx, exportLetterPdf, type ExportHeader } from "@/lib/export";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Database } from "@/integrations/supabase/types";
import { type CoverLetterContent } from "@/lib/cover-letter";

type Letter = Database["public"]["Tables"]["cover_letters"]["Row"];
type Entry = Database["public"]["Tables"]["career_entries"]["Row"];

export function CoverLetterPanel({ letter, busy, disabled, onGenerate, byId, header, jobTitle, company }: { header: ExportHeader; jobTitle: string; company: string | null; letter: Letter | null; busy: boolean; disabled: boolean; onGenerate: () => void; byId: Map<string, Entry> }) {
  const c = letter?.content_json as unknown as CoverLetterContent | undefined;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button onClick={onGenerate} disabled={busy || disabled}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />}{letter ? "Regenerate cover letter" : "Generate cover letter"}</Button>
        {c && <>
          <Button variant="outline" onClick={() => exportLetterPdf(c, header, jobTitle, company).catch(() => toast.error("Couldn't export the PDF. Please try again."))}><FileDown /> PDF</Button>
          <Button variant="outline" onClick={() => exportLetterDocx(c, header, jobTitle, company).catch(() => toast.error("Couldn't export the Word document. Please try again."))}><FileDown /> DOCX</Button>
        </>}
      </div>
      <section className="mx-auto w-full max-w-[850px] space-y-3">
        <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Cover letter {letter && <span className="normal-case">· v{letter.version}</span>}</h3>
        {!c ? (
          <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
            Generate a cover letter for this job. It uses the same entries chosen on the Resume tab, your preferences and this job's details.
          </div>
        ) : (
          <article className={`space-y-4 rounded-xl border border-border bg-background p-8 leading-relaxed sm:p-12 beam ${busy ? "beam-active" : ""}`}>
            <p>{c.greeting}</p>
            {c.opening && <p>{c.opening}</p>}
            {c.body.map((p, i) => (
              <Tooltip key={i}>
                <TooltipTrigger asChild><p className="cursor-help rounded-sm decoration-dotted hover:underline">{p.text}</p></TooltipTrigger>
                <TooltipContent className="max-w-xs">From: {p.source_entry_ids.map((id) => byId.get(id)?.title ?? "removed entry").join(", ")}</TooltipContent>
              </Tooltip>
            ))}
            {c.motivation && <p>{c.motivation}</p>}
            {c.closing && <p>{c.closing}</p>}
            <p className="whitespace-pre-line">{c.signoff}</p>
          </article>
        )}
        {c && c.removed.length > 0 && (
          <div className="space-y-1.5 pt-2">{c.removed.map((r, i) => <p key={i} className="text-sm text-muted-foreground"><span className="line-through">{r.text}</span> <span className="text-destructive">— {r.reason}</span></p>)}</div>
        )}
      </section>
    </div>
  );
}
