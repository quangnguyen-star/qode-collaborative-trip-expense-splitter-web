import { Receipt } from "lucide-react";
import { EmptyState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { TripLayout } from "@/layout/TripLayout";

export default function ExpensesPage({ tripId }: { tripId: string }) {
  return (
    <TripLayout tripId={tripId}>
      <PageHeader title="Expenses" description="Who paid for what on this trip." />
      <EmptyState icon={Receipt} title="No expenses yet" description="Expenses the group records will show up here." />
    </TripLayout>
  );
}
