import { ChevronsUpDown, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";

// The signed-in person, and where Sign out lives. Pass `user` to SidebarLayout or
// TopNavLayout and it appears in the right place: the foot of the sidebar, or the right of
// the top bar. Never put a name + Sign out button in the page body.
export type AppUser = { name: string; email?: string; role?: string };
export type UserMenuProps = {
  user: AppUser;
  onSignOut?: () => void;
  /** Extra items above Sign out, e.g. <DropdownMenuItem asChild><Link href="/settings">Settings</Link></DropdownMenuItem> */
  children?: ReactNode;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

function Identity({ user }: { user: AppUser }) {
  return (
    <>
      <Avatar className="size-8 rounded-lg">
        <AvatarFallback className="rounded-lg">{initials(user.name)}</AvatarFallback>
      </Avatar>
      <span className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{user.name}</span>
        {(user.email || user.role) && (
          <span className="truncate text-xs text-muted-foreground">{user.email ?? user.role}</span>
        )}
      </span>
    </>
  );
}

function MenuItems({ user, onSignOut, children }: UserMenuProps) {
  return (
    <>
      <DropdownMenuLabel className="p-0 font-normal">
        <div className="flex items-center gap-2 px-1 py-1.5">
          <Identity user={user} />
        </div>
      </DropdownMenuLabel>
      {children && (
        <>
          <DropdownMenuSeparator />
          {children}
        </>
      )}
      {onSignOut && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onSignOut}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}

/** Foot of the sidebar (SidebarLayout renders it for you). */
export function SidebarUserMenu(props: UserMenuProps) {
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              data-testid="user-menu"
            >
              <Identity user={props.user} />
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <MenuItems {...props} />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Avatar button for a top bar (TopNavLayout renders it for you). */
export function TopBarUserMenu(props: UserMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Account: ${props.user.name}`} data-testid="user-menu">
          <Avatar className="size-8">
            <AvatarFallback>{initials(props.user.name)}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56 rounded-lg" align="end" sideOffset={4}>
        <MenuItems {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
