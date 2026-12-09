import type { ExpenseWithPermission } from "@scaffold/shared";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { ExpenseForm } from "@/features/expenses/ExpenseForm";
import { ExpenseList } from "@/features/expenses/ExpenseList";
import { MembersPanel } from "@/features/trip/MembersPanel";
import { TripLockBanner } from "@/features/trip/TripLockBanner";
import { request, useTrip } from "@/features/trip/useTrip";
import { TripLayout } from "@/layout/TripLayout";

export default function ExpensesPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  const expenses = useQuery({
    queryKey: ["expenses", tripId],
    queryFn: async () =>
      (
        await request<{ expenses: ExpenseWithPermission[] }>(
          "GET",
          `/api/trips/${tripId}/expenses`,
        )
      ).expenses,
  });
  const locked = trip.data?.trip.locked === true;

  return (
    <TripLayout tripId={tripId}>
      <PageHeader
        title="Expenses"
        description="Who paid for what on this trip."
      />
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
        <div className="space-y-6">
          {locked ? <TripLockBanner /> : null}
          <div className="grid gap-6 lg:grid-cols-2">
            <ExpenseForm
              tripId={tripId}
              members={trip.data.members}
              me={trip.data.member.id}
              currency={trip.data.trip.currency}
              locked={locked}
            />
            {expenses.data && expenses.data.length > 0 ? (
              <ExpenseList
                tripId={tripId}
                detail={trip.data}
                expenses={expenses.data}
              />
            ) : (
              <EmptyState
                icon={Receipt}
                title="No expenses yet"
                description="Add the first expense with the form."
              />
            )}
          </div>
          <MembersPanel tripId={tripId} detail={trip.data} />
        </div>
      )}
    </TripLayout>
  );
}
