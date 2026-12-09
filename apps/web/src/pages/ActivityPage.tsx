import { useInfiniteQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { site } from "@/config/site";
import { describeEvent } from "@/features/activity/describeEvent";
import { NotificationsCard } from "@/features/notifications/NotificationsCard";
import { useTrip } from "@/features/trip/useTrip";
import { TripLayout } from "@/layout/TripLayout";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

const PAGE_SIZE = 20;

export default function ActivityPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  const feed = useInfiniteQuery({
    queryKey: ["activity", tripId],
    queryFn: ({ pageParam }) => api.listActivity(tripId, { limit: PAGE_SIZE, before: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });

  const currency = trip.data?.trip.currency ?? site.currency;
  const events = feed.data?.pages.flatMap((p) => p.events) ?? [];

  return (
    <TripLayout tripId={tripId}>
      <PageHeader title="Activity" description="Everything that happened on this trip, newest first." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          {feed.isLoading ? (
            <LoadingState rows={5} label="Loading activity" />
          ) : feed.isError ? (
            <ErrorState title="Could not load activity" message="Check your connection and try again." onRetry={() => feed.refetch()} />
          ) : events.length === 0 ? (
            <EmptyState icon={History} title="No activity yet" description="Expenses, payments and member changes will show up here." />
          ) : (
            <>
              <Card className="py-0">
                <ul className="divide-y divide-border" data-testid="activity-list">
                  {events.map((e) => (
                    <li key={e.id} className="px-4 py-3" data-testid={`activity-${e.id}`}>
                      <p className="break-words">{describeEvent(e, currency)}</p>
                      <p className="text-sm text-muted-foreground">{formatDateTime(e.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              </Card>
              {feed.hasNextPage ? (
                <Button variant="outline" data-testid="activity-load-more" disabled={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>
                  {feed.isFetchingNextPage ? "Loading..." : "Load more"}
                </Button>
              ) : null}
            </>
          )}
        </div>
        <NotificationsCard tripId={tripId} />
      </div>
    </TripLayout>
  );
}
