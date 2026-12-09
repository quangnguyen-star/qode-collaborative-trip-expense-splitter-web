import type { Member, Trip } from "@scaffold/shared";
import { useQuery } from "@tanstack/react-query";

export type TripDetail = { trip: Trip; member: Member; members: Member[] };

async function fetchTrip(tripId: string): Promise<TripDetail> {
  const res = await fetch(`/api/trips/${tripId}`, { credentials: "include" });
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as TripDetail;
}

// Trip, the signed-in member and every member of the trip (needed for names and split pickers).
export function useTrip(tripId: string) {
  return useQuery({ queryKey: ["trip", tripId], queryFn: () => fetchTrip(tripId) });
}

export function memberName(members: Member[], id: string): string {
  return members.find((m) => m.id === id)?.displayName ?? "Former member";
}
