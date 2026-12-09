import type { Transfer } from "@scaffold/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Scale } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { memberName, useTrip } from "@/features/trip/useTrip";
import { TripLayout } from "@/layout/TripLayout";
import { site } from "@/config/site";
import { minorToMajor } from "@/features/expenses/money";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";

export default function SettlePage({ tripId }: { tripId: string }) {
  const client = useQueryClient();
  const trip = useTrip(tripId);
  const balances = useQuery({ queryKey: ["balances", tripId], queryFn: () => api.getBalances(tripId) });
  const pay = useMutation({
    mutationFn: (t: Transfer) => api.createPayment(tripId, { fromMember: t.from, toMember: t.to, amountCents: t.amountCents }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["balances", tripId] });
      toast.success("Payment recorded");
    },
    onError: () => toast.error("Could not record the payment. Try again."),
  });

  const currency = trip.data?.trip.currency;
  const money = (cents: number) => formatMoney(minorToMajor(cents, currency ?? site.currency), { currency });

  return (
    <TripLayout tripId={tripId}>
      <PageHeader title="Settle up" description={`Balances and payments in ${currency ?? site.currency}, the trip currency.`} />
      {trip.isLoading || balances.isLoading ? (
        <LoadingState rows={4} label="Loading balances" />
      ) : trip.isError || balances.isError || !trip.data || !balances.data ? (
        <ErrorState
          title="Could not load balances"
          message="Check your connection and try again."
          onRetry={() => {
            trip.refetch();
            balances.refetch();
          }}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="py-0 self-start">
            <Table data-testid="balances-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trip.data.members.map((m) => {
                  const net = balances.data.net[m.id] ?? 0;
                  return (
                    <TableRow key={m.id} data-testid={`balance-${m.id}`}>
                      <TableCell className="break-words">{m.displayName}</TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${net > 0 ? "text-success" : net < 0 ? "text-destructive" : "text-muted-foreground"}`}
                        data-testid={`balance-amount-${m.id}`}
                      >
                        {net > 0 ? `is owed ${money(net)}` : net < 0 ? `owes ${money(-net)}` : "settled"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          <Card className="self-start" data-testid="settle-card">
            <CardHeader>
              <CardTitle>Suggested payments</CardTitle>
              <CardDescription>Mark a payment as paid once the money has changed hands.</CardDescription>
            </CardHeader>
            <CardContent>
              {balances.data.transfers.length === 0 ? (
                <EmptyState icon={Scale} title="Everyone is square" description="Nothing to pay right now." />
              ) : (
                <ul className="space-y-3">
                  {balances.data.transfers.map((t) => {
                    const key = `${t.from}-${t.to}`;
                    return (
                      <li key={key} className="flex flex-wrap items-center justify-between gap-3" data-testid={`transfer-${key}`}>
                        <span className="min-w-0 break-words">
                          {memberName(trip.data.members, t.from)} pays {memberName(trip.data.members, t.to)}{" "}
                          <span className="font-medium tabular-nums">{money(t.amountCents)}</span>
                        </span>
                        <Button size="sm" variant="outline" data-testid={`mark-paid-${key}`} disabled={pay.isPending} onClick={() => pay.mutate(t)}>
                          Mark paid
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </TripLayout>
  );
}
