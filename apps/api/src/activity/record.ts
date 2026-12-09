import { activityEvents, db } from "@scaffold/db";
import type { ActivityType } from "@scaffold/shared";
import { newId } from "../auth";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type RecordActivityInput = {
  tripId: string;
  actorId: string | null;
  actorName: string;
  type: ActivityType;
  data: Record<string, unknown>;
};

/** Inserts an activity event inside the caller's transaction, so it rolls back with it. */
export async function recordActivity(tx: Tx, event: RecordActivityInput): Promise<string> {
  const id = newId();
  await tx.insert(activityEvents).values({ id, ...event });
  return id;
}
