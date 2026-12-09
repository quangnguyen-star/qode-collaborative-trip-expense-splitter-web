import type { ReactNode } from "react";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { type NavGroup, navigation } from "@/config/site";
import { AppSidebar } from "./app-sidebar";
import { ModeToggle } from "./mode-toggle";
import type { UserMenuProps } from "./user-menu";

// LAYOUT: sidebar. For admin tools, internal apps and business software with many
// sections. Sidebar on the left (a sheet on phones), slim top bar, then the page.
// Signed-in apps pass `user` (and `onSignOut`): the account menu sits at the foot of the
// sidebar. `actions` go on the right of the top bar (search, notifications).
export function SidebarLayout({
  groups = [{ label: "Menu", items: navigation }],
  user,
  actions,
  children,
}: {
  groups?: NavGroup[];
  user?: UserMenuProps;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar groups={groups} user={user} />
      <SidebarInset>
        {/* z-[5], not z-10: the header only has to sit above the page. At z-10 (the
            sidebar's layer) it paints over the sidebar's edge rail ("Toggle Sidebar"). */}
        <header className="sticky top-0 z-[5] flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <div className="flex flex-1 items-center justify-end gap-2">{actions}</div>
          <ModeToggle />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
