import { cn } from "@/lib/utils";

export const JOB_STATUSES = ["saved", "applied", "outreach", "reply", "interview", "offer", "closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const statusLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function StatusChip({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        status === "offer" && "bg-gold-soft text-gold-foreground",
        status === "closed" && "bg-secondary text-muted-foreground",
        status === "saved" && "border border-border text-muted-foreground",
        !["offer", "closed", "saved"].includes(status) && "bg-primary/10 text-primary",
      )}
    >
      {statusLabel(status)}
    </span>
  );
}
