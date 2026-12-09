import type { ReactNode } from "react";
import { type NavItem, navigation } from "@/config/site";
import { Link, usePathname } from "@/lib/router";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { ModeToggle } from "./mode-toggle";
import { activeHref } from "./nav";
import { TopBarUserMenu, type UserMenuProps } from "./user-menu";

// LAYOUT: top bar. For consumer apps with a few sections (bookings, habits, social,
// personal finance). Links in the top bar on desktop; on a phone they move to a tab bar
// at the bottom of the screen, where thumbs reach. Keep it to 5 links or fewer.
// Signed-in apps pass `user` (and `onSignOut`): an avatar menu on the right of the bar.
export function TopNavLayout({
  items = navigation,
  user,
  children,
}: {
  items?: NavItem[];
  user?: UserMenuProps;
  children: ReactNode;
}) {
  const active = activeHref(usePathname(), items.map((i) => i.href));
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-[5] border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-4">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.href === active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
                  item.href === active && "bg-accent font-medium text-foreground",
                )}
              >
                {item.title}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ModeToggle />
            {user && <TopBarUserMenu {...user} />}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:pb-10">{children}</main>
      <nav
        className="fixed inset-x-0 bottom-0 z-10 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Main"
      >
        <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 py-2 text-xs text-muted-foreground",
                item.href === active && "text-foreground",
              )}
            >
              <item.icon className="size-5" />
              {item.title}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
