import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { CenteredLayout } from "@/components/layout/centered-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { Link } from "@/lib/router";

// The starting page, deliberately plain: it picks no layout for the product. The first
// UI ticket replaces it with the app's real first screen inside the layout DESIGN.md §1
// says fits this product.
export default function StartPage() {
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const status = health.isLoading ? "checking…" : health.data?.status === "ok" ? "ok" : "unreachable";
  return (
    <CenteredLayout wide>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Your app is running</CardTitle>
          <CardDescription>
            Replace this page with your first screen. Pick a layout and copy a pattern from{" "}
            <code className="rounded bg-muted px-1 py-0.5">DESIGN.md</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Badge variant={status === "unreachable" ? "destructive" : "outline"} data-testid="api-status">
            API: {status}
          </Badge>
        </CardContent>
        {import.meta.env.DEV ? (
          <CardFooter>
            <Button asChild variant="outline">
              <Link href="/examples">
                Browse example pages <ArrowRight />
              </Link>
            </Button>
          </CardFooter>
        ) : null}
      </Card>
    </CenteredLayout>
  );
}
