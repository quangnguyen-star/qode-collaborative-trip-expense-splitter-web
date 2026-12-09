import type { Member, Trip } from "@scaffold/shared";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export type TripMember = Member & { removed?: boolean };
export type TripDetail = { trip: Trip & { locked?: boolean }; member: Member; members: TripMember[] };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
  ) {
    super(`${status}`);
  }
}

// JSON request that throws ApiError carrying the HTTP status and the server's error code.
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: "include",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(res.status, data?.error ?? null);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

async function fetchTrip(tripId: string): Promise<TripDetail> {
  return request<TripDetail>("GET", `/api/trips/${tripId}`);
}

// Trip, the signed-in member and every member of the trip (needed for names and split pickers).
export function useTrip(tripId: string) {
  return useQuery({ queryKey: ["trip", tripId], queryFn: () => fetchTrip(tripId) });
}

export function memberName(members: Member[], id: string): string {
  return members.find((m) => m.id === id)?.displayName ?? "Former member";
}

// Everything a change can affect: the trip (lock, members), the expense list and the balances.
export function refreshTrip(client: QueryClient, tripId: string) {
  return Promise.all(
    ["trip", "expenses", "balances"].map((key) => client.invalidateQueries({ queryKey: [key, tripId] })),
  );
}

// A 403 or 409 means the screen was stale: tell the user and refetch instead of crashing.
export function handleMutationError(client: QueryClient, tripId: string, err: unknown, fallback: string) {
  if (err instanceof ApiError && err.status === 409 && err.code === "trip_locked") {
    toast.error("This trip is locked. Only the organizer can change expenses.");
  } else if (err instanceof ApiError && err.status === 403) {
    toast.error("You do not have permission to do that.");
  } else if (err instanceof ApiError && err.status === 409) {
    toast.error("That change conflicts with the current trip. The page was refreshed.");
  } else {
    toast.error(fallback);
  }
  void refreshTrip(client, tripId);
}
