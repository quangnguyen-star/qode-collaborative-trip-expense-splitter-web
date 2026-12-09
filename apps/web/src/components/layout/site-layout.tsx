import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { type NavItem, navigation, site } from "@/config/site";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { ModeToggle } from "./mode-toggle";

// LAYOUT: website. For public pages: landing page, shop, blog, docs, portfolio. Header
// with links and a call to action, full-width page sections, and a footer. On a phone
// the links open in a sheet.
export function SiteLayout({
  links = navigation,
  actions,
  children,
}: {
  links?: NavItem[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-[5] border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 md:px-6">
          <Brand />
          <nav className="hidden items-center gap-6 text-sm md:flex" aria-label="Main">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="text-muted-foreground transition-colors hover:text-foreground">
                {l.title}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ModeToggle />
            <div className="hidden items-center gap-2 sm:flex">{actions}</div>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader>
                  <SheetTitle>{site.name}</SheetTitle>
                </SheetHeader>
                <nav className="grid gap-1 px-4" aria-label="Mobile">
                  {links.map((l) => (
                    <Link key={l.href} href={l.href} className="rounded-md px-2 py-2 hover:bg-accent">
                      {l.title}
                    </Link>
                  ))}
                </nav>
                <div className="grid gap-2 px-4">{actions}</div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between md:px-6">
          <Brand className="text-foreground" />
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-foreground">
                {l.title}
              </Link>
            ))}
          </nav>
          <p>
            © {new Date().getFullYear()} {site.name}
          </p>
        </div>
      </footer>
    </div>
  );
}

// One full-width band of a page. `muted` alternates the background between sections.
export function Section({ children, muted, className }: { children: ReactNode; muted?: boolean; className?: string }) {
  return (
    <section className={muted ? "bg-muted/50" : undefined}>
      <div className={cn("mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24", className)}>{children}</div>
    </section>
  );
}
