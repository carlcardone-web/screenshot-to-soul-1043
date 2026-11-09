import { useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";

export function TagInput({
  value,
  onChange,
  placeholder,
  id,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  id?: string;
}) {
  const [draft, setDraft] = useState("");
  const commit = () => {
    const parts = draft.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) onChange(Array.from(new Set([...value, ...parts])));
    setDraft("");
  };
  return (
    <div className="space-y-2">
      <Input
        id={id}
        value={draft}
        placeholder={placeholder ?? "Type and press Enter"}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commit();
          }
        }}
      />
      {value.length > 0 && (
        <div className="flex flex-col items-start gap-2.5 pt-1">
          {value.map((t) => (
            <span key={t} className="inline-flex max-w-full items-start gap-3 rounded-xl bg-secondary px-4 py-3 text-sm leading-relaxed">
              <span>{t}</span>
              <button
                type="button"
                aria-label={`Remove ${t}`}
                className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() => onChange(value.filter((x) => x !== t))}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
