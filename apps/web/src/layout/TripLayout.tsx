import type { ReactNode } from "react";
import { TopNavLayout } from "@/components/layout/top-nav-layout";
import { tripNavigation } from "@/config/site";

// Top-bar layout for every page inside one trip (itinerary, expenses, settle up, activity).
export function TripLayout({ tripId, children }: { tripId: string; children: ReactNode }) {
  return <TopNavLayout items={tripNavigation(tripId)}>{children}</TopNavLayout>;
}
