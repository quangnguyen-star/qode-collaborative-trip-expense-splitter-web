import { formatMoney } from "@/lib/format";
import { ArrowUpRight, CreditCard, UserPlus, Users } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "@/lib/router";
import { customers, monthlyRevenue } from "./data";
import { StatusBadge } from "./status-badge";

// EXAMPLE: a dashboard. A row of stat cards (figure + change), one main chart, one short
// table that links to the full list. Chart colours come from --chart-* tokens.
const chartConfig = { revenue: { label: "Revenue", color: "var(--chart-1)" } } satisfies ChartConfig;

export default function DashboardExample() {
  const last = monthlyRevenue[monthlyRevenue.length - 1];
  const prev = monthlyRevenue[monthlyRevenue.length - 2];
  const stats = [
    { label: "Monthly revenue", value: formatMoney(last.revenue), change: `+${Math.round(((last.revenue - prev.revenue) / prev.revenue) * 100)}% from last month`, icon: CreditCard },
    { label: "Customers", value: String(customers.length), change: "+2 this month", icon: Users },
    { label: "Sign-ups", value: String(last.signups), change: `+${last.signups - prev.signups} from last month`, icon: UserPlus },
  ];
  return (
    <>
      <PageHeader title="Overview" description="How the business did over the last six months." />
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} className="gap-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardDescription>{s.label}</CardDescription>
              <s.icon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums">{s.value}</div>
              <p className="text-sm text-muted-foreground">{s.change}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>June to November</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <AreaChart data={monthlyRevenue} margin={{ left: 8, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} interval={0} padding={{ left: 12, right: 12 }} />
                <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                <Area dataKey="revenue" type="monotone" fill="var(--color-revenue)" fillOpacity={0.15} stroke="var(--color-revenue)" strokeWidth={2} />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between">
            <div className="space-y-1.5">
              <CardTitle>Top customers</CardTitle>
              <CardDescription>By monthly revenue</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/examples/list">All <ArrowUpRight /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Customer</TableHead><TableHead>Status</TableHead><TableHead className="text-right">MRR</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {[...customers].sort((a, b) => b.mrr - a.mrr).slice(0, 4).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell><StatusBadge status={c.status} /></TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(c.mrr)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
