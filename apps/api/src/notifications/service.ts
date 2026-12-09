import { activityEvents, db, members, trips } from "@scaffold/db";
import { and, asc, eq, gt, isNotNull, isNull, lt, lte, or } from "drizzle-orm";
import { buildDigest } from "./digest";
import { getMailer, type Mailer } from "./mailer";

type MemberRow = typeof members.$inferSelect;

let clock: () => Date = () => new Date();

/** Tests drive the clock (throttle window, cursors); pass null to restore the real one. */
export function setClock(fn: (() => Date) | null) {
  clock = fn ?? (() => new Date());
}
export const now = () => clock();

export const THROTTLE_MS = 60_000;
const lastManualSend = new Map<string, number>();

/** True when the member sent a summary less than a minute ago; otherwise records this attempt. */
export function throttled(memberId: string, at: Date): boolean {
  const last = lastManualSend.get(memberId);
  if (last !== undefined && at.getTime() - last < THROTTLE_MS) return true;
  lastManualSend.set(memberId, at.getTime());
  return false;
}

/** Forgets a recorded attempt so a failed send does not throttle the retry. */
export function releaseThrottle(memberId: string) {
  lastManualSend.delete(memberId);
}

export function resetThrottle() {
  lastManualSend.clear();
}

async function eventsSince(tripId: string, after: Date, until: Date) {
  return db
    .select()
    .from(activityEvents)
    .where(
      and(
        eq(activityEvents.tripId, tripId),
        gt(activityEvents.createdAt, after),
        lte(activityEvents.createdAt, until),
      ),
    )
    .orderBy(asc(activityEvents.createdAt), asc(activityEvents.id));
}

const cursorOf = (m: Pick<MemberRow, "lastDigestAt" | "createdAt">) => m.lastDigestAt ?? m.createdAt;

async function composeAndSend(
  mailer: Mailer,
  member: MemberRow,
  trip: { id: string; name: string; currency: string },
  events: Awaited<ReturnType<typeof eventsSince>>,
) {
  const { subject, text } = buildDigest({
    tripId: trip.id,
    tripName: trip.name,
    tripCurrency: trip.currency,
    events,
    appUrl: process.env.FLEET_APP_URL,
  });
  await mailer.send({ to: member.email as string, subject, text });
}

/** Emails the member the events since their cursor and advances it. Caller checked email and throttle. */
export async function sendSummaryNow(
  mailer: Mailer,
  member: MemberRow,
  at: Date,
): Promise<{ sent: boolean; eventCount: number }> {
  const [trip] = await db.select().from(trips).where(eq(trips.id, member.tripId));
  if (!trip) return { sent: false, eventCount: 0 };
  const events = await eventsSince(member.tripId, cursorOf(member), at);
  if (events.length === 0) return { sent: false, eventCount: 0 };
  await composeAndSend(mailer, member, trip, events);
  await db.update(members).set({ lastDigestAt: at }).where(eq(members.id, member.id));
  return { sent: true, eventCount: events.length };
}

/** 08:00 UTC of the most recent day whose 08:00 is not after `at`. */
export function digestWindowStart(at: Date): Date {
  const start = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), 8));
  if (start.getTime() > at.getTime()) start.setUTCDate(start.getUTCDate() - 1);
  return start;
}

/**
 * Emails every opted-in member who has new events. Each send first claims the member with a
 * conditional UPDATE, so concurrent runs (or replicas) cannot both send. Returns how many were sent.
 */
export async function runDailyDigest(at: Date = now()): Promise<number> {
  const mailer = await getMailer();
  if (!mailer) return 0;
  const windowStart = digestWindowStart(at);
  const rows = await db
    .select({ member: members, trip: trips })
    .from(members)
    .innerJoin(trips, eq(trips.id, members.tripId))
    .where(
      and(
        eq(members.digestEnabled, true),
        isNotNull(members.email),
        isNull(members.removedAt),
        or(isNull(members.lastDigestAt), lt(members.lastDigestAt, windowStart)),
      ),
    );

  let sent = 0;
  for (const { member, trip } of rows) {
    try {
      const events = await eventsSince(member.tripId, cursorOf(member), at);
      if (events.length === 0) continue;
      const claimed = await db
        .update(members)
        .set({ lastDigestAt: at })
        .where(
          and(
            eq(members.id, member.id),
            or(isNull(members.lastDigestAt), lt(members.lastDigestAt, windowStart)),
          ),
        )
        .returning({ id: members.id });
      if (claimed.length === 0) continue;
      try {
        await composeAndSend(mailer, member, trip, events);
        sent += 1;
      } catch (e) {
        await db
          .update(members)
          .set({ lastDigestAt: member.lastDigestAt })
          .where(and(eq(members.id, member.id), eq(members.lastDigestAt, at)));
        throw e;
      }
    } catch (e) {
      console.error(`daily digest failed for member ${member.id}: ${(e as Error).message}`);
    }
  }
  return sent;
}

/** Hourly in-process tick; runs the digest when the UTC hour is 08. Never started under test. */
export function startDigestScheduler(): NodeJS.Timeout | null {
  if (process.env.NODE_ENV === "test") return null;
  const timer = setInterval(() => {
    const at = new Date();
    if (at.getUTCHours() !== 8) return;
    runDailyDigest(at).catch((e) => console.error(`daily digest failed: ${(e as Error).message}`));
  }, 60 * 60 * 1000);
  timer.unref();
  return timer;
}
