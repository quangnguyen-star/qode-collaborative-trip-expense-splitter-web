import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/lib/router";

// Every example page, grouped by the layout it uses. Dev only.
const groups = [
  {
    layout: "Sidebar",
    when: "Admin tools, internal apps, business software with many sections",
    pages: [
      ["Dashboard", "/examples/dashboard", "Stat cards, one chart, a short table"],
      ["List", "/examples/list", "Search, filter, table, row actions, all states"],
      ["Detail", "/examples/list/c-102", "Breadcrumb, actions, facts in cards"],
      ["Form", "/examples/form", "Validation, errors under fields, toast"],
      ["Settings", "/examples/settings", "Tabs, switch rows, save per card"],
    ],
  },
  {
    layout: "Top bar",
    when: "Consumer apps with five sections or fewer; tabs at the bottom on phones",
    pages: [["Bookings", "/examples/bookings", "Upcoming and past items, one main action"]],
  },
  {
    layout: "Website",
    when: "Public pages: landing, shop, blog, docs, portfolio",
    pages: [
      ["Landing page", "/examples/landing", "Hero, features, pricing, call to action"],
      ["Shop", "/examples/shop", "Category filter, product card grid"],
    ],
  },
  {
    layout: "Centred",
    when: "One focused task: sign in, onboarding, checkout",
    pages: [["Sign in", "/examples/login", "Card form, no navigation"]],
  },
];

export default function ExamplesIndex() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Example pages</h1>
      <p className="mt-1 text-muted-foreground">
        Patterns to copy, grouped by layout. Development only; production builds leave them out.
      </p>
      <div className="mt-8 space-y-10">
        {groups.map((g) => (
          <section key={g.layout}>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-lg font-semibold">{g.layout} layout</h2>
              <p className="text-sm text-muted-foreground">{g.when}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.pages.map(([title, href, what]) => (
                <Link key={href} href={href} className="group">
                  <Card className="h-full transition-colors group-hover:bg-accent">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        {title} <ArrowRight className="size-4 text-muted-foreground" />
                      </CardTitle>
                      <CardDescription>{what}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-10 text-sm text-muted-foreground">
        <Badge variant="outline">Tip</Badge> Add <code>?state=loading</code>, <code>?state=empty</code> or{" "}
        <code>?state=error</code> to the List page to see each state.
      </p>
    </div>
  );
}
