import { activityEvents, db, members, trips } from "@scaffold/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { newId } from "../auth";
import { recordActivity } from "./record";

describe.skipIf(!process.env.DATABASE_URL)("recordActivity", () => {
  async function seedTrip() {
    const tripId = newId();
    const memberId = newId();
    await db.insert(trips).values({ id: tripId, name: "T", currency: "EUR", inviteToken: newId(), createdBy: memberId });
    await db.insert(members).values({ id: memberId, tripId, displayName: "Ana", role: "owner", sessionSecretHash: "h" });
    return { tripId, memberId };
  }

  it("stores the event with its payload", async () => {
    const { tripId, memberId } = await seedTrip();
    const id = await db.transaction((tx) =>
      recordActivity(tx, { tripId, actorId: memberId, actorName: "Ana", type: "trip.locked", data: {} }),
    );
    const [row] = await db.select().from(activityEvents).where(eq(activityEvents.id, id));
    expect(row?.type).toBe("trip.locked");
    expect(row?.actorName).toBe("Ana");
  });

  it("rolls back with the caller's transaction", async () => {
    const { tripId, memberId } = await seedTrip();
    await expect(
      db.transaction(async (tx) => {
        await recordActivity(tx, { tripId, actorId: memberId, actorName: "Ana", type: "trip.locked", data: {} });
        throw new Error("abort");
      }),
    ).rejects.toThrow("abort");
    const rows = await db.select().from(activityEvents).where(eq(activityEvents.tripId, tripId));
    expect(rows).toHaveLength(0);
  });
});
