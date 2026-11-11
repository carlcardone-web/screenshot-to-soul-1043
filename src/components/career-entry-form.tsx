import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/tag-input";
import { CAREER_TYPES } from "@/lib/career-groups";
import { additionalCareerFields, CAREER_FIELDS, careerEntryError, changeCareerType, type CareerDraft, type CareerType } from "@/lib/career-fields";
import { separateCareerLocation } from "@/lib/career-location";

export function CareerEntryForm({ initial, onSave, onCancel, saveLabel = "Save" }: {
  initial: CareerDraft;
  onSave: (entry: CareerDraft) => Promise<void> | void;
  onCancel: () => void;
  saveLabel?: string;
}) {
  const [entry, setEntry] = useState(initial);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const renderField = (f: typeof CAREER_FIELDS.role[number]) => (
    <div key={f.key} className={`min-w-0 space-y-2 ${f.multiline || f.key === "title" || f.key === "publication_link" || f.key === "publication_authors" || f.key === "appearance_link" ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={`${id}-${f.key}`}>{f.label}{f.key === "title" ? " *" : ""}</Label>
      {f.multiline ? <Textarea id={`${id}-${f.key}`} rows={5} value={entry[f.key] ?? ""} placeholder={f.placeholder} onChange={(e) => setEntry((p) => ({ ...p, [f.key]: e.target.value || null }))} />
        : <Input id={`${id}-${f.key}`} value={entry[f.key] ?? ""} placeholder={f.placeholder} required={f.key === "title"} onChange={(e) => setEntry((p) => ({ ...p, [f.key]: f.key === "title" ? e.target.value : e.target.value || null }))} />}
    </div>
  );
  const additional = additionalCareerFields(entry);
  return <form className="space-y-6 rounded-xl border border-border p-5 beam" onSubmit={async (e) => {
    e.preventDefault();
    const error = careerEntryError(entry);
    if (error) return void toast.error(error);
    setBusy(true);
    try { await onSave(separateCareerLocation(entry)); } finally { setBusy(false); }
  }}>
    <div className="space-y-2">
      <Label htmlFor={`${id}-type`}>Type</Label>
      <Select value={entry.type} onValueChange={(value) => setEntry((p) => changeCareerType(p, value as CareerType))}>
        <SelectTrigger id={`${id}-type`} aria-label="Entry type"><SelectValue /></SelectTrigger>
        <SelectContent>{CAREER_TYPES.map((type) => <SelectItem key={type} value={type}>{type === "volunteer" ? "Voluntary work" : type.charAt(0).toUpperCase() + type.slice(1)}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <div className="grid gap-5 sm:grid-cols-2">{CAREER_FIELDS[entry.type].map(renderField)}</div>
    {additional.length > 0 && <details className="space-y-4">
      <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Additional details</summary>
      <div className="grid gap-5 pt-4 sm:grid-cols-2">{additional.map(renderField)}</div>
    </details>}
    <div className="space-y-2"><Label htmlFor={`${id}-tags`}>Keywords</Label><TagInput id={`${id}-tags`} value={entry.tags} onChange={(tags) => setEntry((p) => ({ ...p, tags }))} /></div>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{saveLabel}</Button></div>
  </form>;
}