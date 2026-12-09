import { ListChecks } from "lucide-react";
import { EmptyState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { TripLayout } from "@/layout/TripLayout";

export default function ItineraryPage({ tripId }: { tripId: string }) {
  return (
    <TripLayout tripId={tripId}>
      <PageHeader title="Itinerary" description="Everything the group is planning, with votes." />
      <EmptyState icon={ListChecks} title="Nothing planned yet" description="Activities, restaurants and stays the group adds will show up here." />
    </TripLayout>
  );
}
