import { useState } from "react";
import { X } from "lucide-react";
import { CareerEntryForm } from "@/components/career-entry-form";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { additionalCareerFields, CAREER_FIELDS } from "@/lib/career-fields";
import {
  entryForDestination,
  similarEntry,
  type ConsultationEntry,
  type ConsultationProposal,
  type ExistingEntry,
} from "@/lib/consultation";

const NEW = "new";
const typeName = (type: ConsultationEntry["type"]) => (type === "volunteer" ? "voluntary work" : type);

/** One suggestion: what would change, where it goes, and the button that saves it. */
export function ConsultationProposalCard({
  proposal,
  entries,
  disabled,
  editing,
  onEditing,
  onSave,
  onDismiss,
}: {
  proposal: ConsultationProposal;
  entries: ExistingEntry[] | null;
  disabled: boolean;
  editing: boolean;
  onEditing: (on: boolean) => void;
  onSave: (entry: ConsultationEntry, targetId: string | null) => Promise<void>;
  onDismiss: () => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const all = entries ?? [];
  const destination =
    chosen ?? proposal.target_entry_id ?? similarEntry(proposal.entry, all)?.id ?? NEW;
  const current = all.find((e) => e.id === destination) ?? null;
  const next = entryForDestination(proposal, current);
  const saved = current as ConsultationEntry | null;
  const rows = [...CAREER_FIELDS[next.type], ...additionalCareerFields(next)]
    .map((f) => ({ key: f.key as string, label: f.label, before: saved?.[f.key] ?? "", after: next[f.key] ?? "" }))
    .concat({
      key: "tags",
      label: "Keywords",
      before: saved?.tags.join(", ") ?? "",
      after: next.tags.join(", "),
    })
    .filter((r) => r.after && r.after !== r.before && (current || r.key !== "title"));
  const options = [...all].sort(
    (a, b) => Number(b.type === next.type) - Number(a.type === next.type) || a.title.localeCompare(b.title),
  );

  if (editing)
    return (
      <div>
        <p className="mb-3 text-sm text-muted-foreground">
          {current ? `Updating “${current.title}”` : "Creating a new entry"}
        </p>
        <CareerEntryForm
          initial={next}
          saveLabel={current ? "Update entry" : "Create entry"}
          onCancel={() => onEditing(false)}
          onSave={(entry) => onSave({ ...next, ...entry }, current?.id ?? null)}
        />
      </div>
    );

  return (
    <article aria-label={`Suggestion: ${next.title}`} className="space-y-4 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {current ? `Update to your existing ${typeName(next.type)}` : `New ${typeName(next.type)}`}
          </p>
          <h4 className="break-words font-medium">{current?.title ?? next.title}</h4>
        </div>
        <Button
          size="icon"
          variant="ghost"
          aria-label={`Dismiss ${next.title}`}
          disabled={disabled}
          onClick={onDismiss}
        >
          <X />
        </Button>
      </div>
      {rows.length > 0 ? (
        <dl className="space-y-3 text-sm">
          {rows.map((r) => (
            <div key={r.key} className="space-y-1">
              <dt className="text-xs text-muted-foreground">{r.label}</dt>
              {r.before && (
                <dd className="whitespace-pre-line break-words text-muted-foreground line-through">
                  <span className="sr-only">Before: </span>
                  {r.before}
                </dd>
              )}
              <dd className="whitespace-pre-line break-words">
                {r.before && <span className="sr-only">After: </span>}
                {r.after}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        current && <p className="text-sm text-muted-foreground">This entry already says this.</p>
      )}
      <blockquote className="break-words text-sm text-muted-foreground">
        You said: “{proposal.evidence}”
      </blockquote>
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Save to</p>
        <Select
          value={current ? destination : NEW}
          onValueChange={setChosen}
          disabled={disabled || !entries}
        >
          <SelectTrigger aria-label="Save to">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-w-[calc(100vw-3rem)]">
            <SelectItem value={NEW}>Create a new entry</SelectItem>
            {options.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {[e.title, e.organisation].filter(Boolean).join(" — ")} ({typeName(e.type)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={disabled || !entries || rows.length === 0 && current !== null}
          onClick={() => onSave(next, current?.id ?? null)}
        >
          {current ? "Update entry" : "Create entry"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || !entries}
          onClick={() => onEditing(true)}
        >
          Edit first
        </Button>
      </div>
    </article>
  );
}
