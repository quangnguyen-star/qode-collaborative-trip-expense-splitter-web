import { Scale } from "lucide-react";
import { EmptyState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { TripLayout } from "@/layout/TripLayout";

export default function SettlePage({ tripId }: { tripId: string }) {
  return (
    <TripLayout tripId={tripId}>
      <PageHeader title="Settle up" description="The fewest payments that square everyone up." />
      <EmptyState icon={Scale} title="Everyone is square" description="Balances and suggested payments appear once expenses are recorded." />
    </TripLayout>
  );
}
