import { useQuery } from "@tanstack/react-query";
import { ListChecks } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { AddItemDialog } from "@/features/itinerary/AddItemDialog";
import { ItemCard } from "@/features/itinerary/ItemCard";
import { InviteLink } from "@/features/trip/InviteLink";
import { useTrip } from "@/features/trip/useTrip";
import { TripLayout } from "@/layout/TripLayout";
import { api } from "@/lib/api";

export default function ItineraryPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  const items = useQuery({ queryKey: ["items", tripId], queryFn: () => api.listItems(tripId) });

  return (
    <TripLayout tripId={tripId}>
      <PageHeader
        title={trip.data?.trip.name ?? "Itinerary"}
        description="Everything the group is planning, with votes."
        actions={<AddItemDialog tripId={tripId} />}
      />
      <div className="space-y-6">
        {trip.data ? <InviteLink token={trip.data.trip.inviteToken} /> : null}
        {items.isLoading ? (
          <LoadingState rows={3} label="Loading itinerary" />
        ) : items.isError ? (
          <ErrorState title="Could not load the itinerary" message="Check your connection and try again." onRetry={() => items.refetch()} />
        ) : items.data && items.data.length > 0 ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {items.data.map((item) => (
              <li key={item.id}>
                <ItemCard item={item} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={ListChecks} title="Nothing planned yet" description="Use Add item to suggest an activity, restaurant or stay." />
        )}
      </div>
    </TripLayout>
  );
}
