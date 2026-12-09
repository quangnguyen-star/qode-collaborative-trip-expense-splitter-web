import { Activity, Home, ListChecks, Receipt, Scale, type LucideIcon } from "lucide-react";

// The app's name, locale and navigation. Every layout reads its links from here, so adding
// a page = adding its route in App.tsx AND an entry below.
export const site = {
  name: "Tripsplit",
  description: "Plan a group trip together and settle up fairly",
  // Used by lib/format.ts for every date, number and price on screen.
  locale: "en-US",
  currency: "USD",
};

export type NavItem = { title: string; href: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

export const navigation: NavItem[] = [{ title: "Home", href: "/", icon: Home }];

export const routes = {
  home: "/",
  join: (token: string) => `/join/${token}`,
  itinerary: (tripId: string) => `/trips/${tripId}/itinerary`,
  expenses: (tripId: string) => `/trips/${tripId}/expenses`,
  settle: (tripId: string) => `/trips/${tripId}/settle`,
  activity: (tripId: string) => `/trips/${tripId}/activity`,
};

// The signed-in trip area: four sections, one top-bar link each.
export function tripNavigation(tripId: string): NavItem[] {
  return [
    { title: "Itinerary", href: routes.itinerary(tripId), icon: ListChecks },
    { title: "Expenses", href: routes.expenses(tripId), icon: Receipt },
    { title: "Settle up", href: routes.settle(tripId), icon: Scale },
    { title: "Activity", href: routes.activity(tripId), icon: Activity },
  ];
}
