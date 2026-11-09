import { FileUp } from "lucide-react";

export const CV_ACCEPT =
  ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

/** Dashed drop-zone label that opens the file picker and reports the chosen CV file. */
export function CvFileDrop({
  file,
  onFile,
  className = "",
}: {
  file: File | null;
  onFile: (file: File | null) => void;
  className?: string;
}) {
  return (
    <label
      className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-secondary px-6 py-12 text-center hover:border-primary ${className}`}
    >
      <FileUp className="size-6 text-primary" />
      <span className="font-medium">{file ? file.name : "Choose a file"}</span>
      <span className="text-sm text-muted-foreground">PDF, Word (.docx) or text</span>
      <input
        type="file"
        className="sr-only"
        accept={CV_ACCEPT}
        onChange={(e) => {
          onFile(e.target.files?.[0] ?? null);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}
