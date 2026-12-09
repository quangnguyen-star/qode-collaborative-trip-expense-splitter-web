// Seeds the trip the QA user's journeys start from: the QA user as owner plus one more member.
// Usage: node apps/api/dist/qa/seed.cjs <qa-run-id> <qa-login-email>   (DATABASE_URL, SESSION_SECRET in the env)
// Prints one JSON object of ids. Each call adds a new, nonce-tagged member and never assumes an empty database.
import { randomBytes } from "node:crypto";
import { db, getPool, trips } from "@scaffold/db";
import { eq } from "drizzle-orm";
import { addQaMember, createOtherQaTrip, assertQaEmail, mintQaSession } from "./member";

async function main() {
  const runId = (process.argv[2] ?? "").trim();
  if (!runId) throw new Error("the QA run id is required");
  const email = assertQaEmail(process.argv[3]);

  const { tripId, memberId } = await mintQaSession(email, `QA RUN ${runId} trip`);
  const guestName = `QA RUN ${runId} guest ${randomBytes(3).toString("hex")}`;
  const guestId = await addQaMember(tripId, guestName);
  const otherTripId = await createOtherQaTrip(`QA RUN ${runId} other trip ${randomBytes(3).toString("hex")}`);
  const [trip] = await db.select().from(trips).where(eq(trips.id, tripId));
  process.stdout.write(
    `${JSON.stringify({
      trip_id: tripId,
      trip_name: trip?.name ?? "",
      invite_token: trip?.inviteToken ?? "",
      other_trip_id: otherTripId,
      owner_member_id: memberId,
      owner_name: email,
      guest_member_id: guestId,
      guest_name: guestName,
    })}\n`,
  );
}

main()
  .then(() => getPool().end())
  .catch((err: unknown) => {
    console.error(`qa-seed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
