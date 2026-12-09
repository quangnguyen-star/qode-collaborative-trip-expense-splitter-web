import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";

// LAYOUT: centred. For one focused task: sign in, sign up, onboarding, checkout, a
// confirmation. No navigation to distract; the app name on top, the task in the middle.
export function CenteredLayout({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6">
      <Brand />
      <div className={cn("w-full", wide ? "max-w-xl" : "max-w-sm")}>{children}</div>
    </div>
  );
}
