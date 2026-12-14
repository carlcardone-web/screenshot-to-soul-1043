import { useRef, type KeyboardEvent } from "react";

/** Click-to-edit text right on the document; commits on blur or Enter, Escape reverts. */
export function InlineEdit({ value, onCommit, label, multiline = false, className = "" }: {
  value: string;
  onCommit?: ((next: string) => void) | undefined;
  label: string;
  multiline?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  if (!onCommit) return <>{value}</>;
  const onKey = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === "Escape") { if (ref.current) ref.current.textContent = value; ref.current?.blur(); }
    if (e.key === "Enter" && (!multiline || !e.shiftKey)) { e.preventDefault(); ref.current?.blur(); }
  };
  return (
    <span
      ref={ref}
      role="textbox"
      aria-label={label}
      tabIndex={0}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      onKeyDown={onKey}
      onBlur={(e) => {
        const next = (e.currentTarget.textContent ?? "").replace(/\s+/g, " ").trim();
        if (next !== value.trim()) onCommit(next);
      }}
      className={`-mx-0.5 cursor-text rounded px-0.5 outline-hidden transition-colors hover:bg-gold-soft focus:bg-gold-soft focus:ring-1 focus:ring-primary/40 ${className}`}
    >{value}</span>
  );
}
