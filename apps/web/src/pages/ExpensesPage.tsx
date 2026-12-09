import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ExpenseForm } from "@/features/expenses/ExpenseForm";
import { memberName, useTrip } from "@/features/trip/useTrip";
import { TripLayout } from "@/layout/TripLayout";
import { api } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";

export default function ExpensesPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  const expenses = useQuery({ queryKey: ["expenses", tripId], queryFn: () => api.listExpenses(tripId) });
  const currency = trip.data?.trip.currency;

  return (
    <TripLayout tripId={tripId}>
      <PageHeader title="Expenses" description="Who paid for what on this trip." />
      {trip.isLoading || expenses.isLoading ? (
        <LoadingState rows={4} label="Loading expenses" />
      ) : trip.isError || expenses.isError || !trip.data ? (
        <ErrorState
          title="Could not load expenses"
          message="Check your connection and try again."
          onRetry={() => {
            trip.refetch();
            expenses.refetch();
          }}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <ExpenseForm tripId={tripId} members={trip.data.members} me={trip.data.member.id} currency={trip.data.trip.currency} />
          {expenses.data && expenses.data.length > 0 ? (
            <ul className="space-y-3 self-start">
              {expenses.data.map((e) => (
                <li key={e.id}>
                  <Card data-testid={`expense-${e.id}`}>
                    <CardContent className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium break-words">{e.description}</p>
                        <p className="text-sm text-muted-foreground">
                          Paid by {memberName(trip.data.members, e.paidBy)} on {formatDate(e.createdAt)}
                        </p>
                        <Badge variant="secondary">{e.splitMode === "equal" ? "Split equally" : "Exact amounts"}</Badge>
                      </div>
                      <p className="font-medium tabular-nums">{formatMoney(e.amountCents / 100, { currency })}</p>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Receipt} title="No expenses yet" description="Add the first expense with the form." />
          )}
        </div>
      )}
    </TripLayout>
  );
}
