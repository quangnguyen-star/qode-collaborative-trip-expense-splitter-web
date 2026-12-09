import { Boxes } from "lucide-react";
import { site } from "@/config/site";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";

// The app's name and mark. Replace the icon with the product's logo when there is one.
export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 font-semibold", className)}>
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Boxes className="size-4" />
      </span>
      <span className="truncate">{site.name}</span>
    </Link>
  );
}
