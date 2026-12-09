import { Badge } from "@/components/ui/badge";
import type { Status } from "./data";

// Status is shown with a Badge whose colour comes from a token, never a hand-picked colour.
const styles: Record<Status, string> = {
  active: "border-success/30 bg-success/10 text-success",
  trial: "border-warning/30 bg-warning/10 text-warning",
  paused: "",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge variant="outline" className={styles[status]}>
      {status[0].toUpperCase() + status.slice(1)}
    </Badge>
  );
}
