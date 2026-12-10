import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const tone: Record<string, string> = {
  FUNDED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  RELEASED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  DISPUTED: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200",
  AWAITING_FUNDING: "bg-amber-100 text-amber-900 dark:bg-sky-950 dark:text-sky-200",
  DELIVERED_LIVE_WINDOW: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  REVISION_REQUESTED: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  IN_PROGRESS: "bg-indigo-100 text-indigo-900",
  DRAFT_SUBMITTED: "bg-violet-100 text-violet-900",
  CANCELLED: "bg-muted text-muted-foreground",
  REFUNDED: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <Badge variant="secondary" className={cn("whitespace-normal px-3 py-1 text-left", tone[status] ?? "bg-secondary text-secondary-foreground")}>
      {label}
    </Badge>
  );
}
