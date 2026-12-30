import {
  CreateTripRequestSchema,
  LockTripRequestSchema,
  JoinTripRequestSchema,
  type CreateTripResponse,
  type InviteInfo,
  type JoinTripResponse,
} from "@scaffold/shared";
import { db, expenses, members, trips } from "@scaffold/db";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { recordActivity } from "../activity/record";
import {
  clearSession,
  memberFromCookies,
  newId,
  randomToken,
  requireMember,
  sessionTripIds,
  startSession,
} from "../auth";

type TripRow = typeof trips.$inferSelect;
type MemberRow = typeof members.$inferSelect;

const UpdateTripRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    destination: z.string().trim().max(120).nullable(),
    startDate: z.string().date().nullable(),
    endDate: z.string().date().nullable(),
    currency: z
      .string()
      .trim()
      .length(3)
      .transform((c) => c.toUpperCase()),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "no fields to update" });

const toTrip = (t: TripRow) => ({
  ...t,
  locked: t.lockedAt !== null,
  lockedAt: t.lockedAt?.toISOString() ?? null,
  createdAt: t.createdAt.toISOString(),
});
const toMember = (m: MemberRow) => ({
  id: m.id,
  tripId: m.tripId,
  displayName: m.displayName,
  role: m.role,
  removed: m.removedAt !== null,
  createdAt: m.createdAt.toISOString(),
});

const notFound = (res: Response) =>
  res.status(404).json({ error: "not_found" });
const badRequest = (res: Response, issues: unknown) =>
  res.status(400).json({ error: "invalid_request", issues });

export const tripsRouter = Router();

// Creating a trip is open on purpose: a first-time visitor creates one and becomes its owner,
// signed in by the session cookie this handler sets. Input is bounded by CreateTripRequestSchema;
// this stricter limiter stops one client from bulk-creating trips.
export const createTripLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.SCAN_TEST_FLAWS === "1",
});

tripsRouter.post("/trips", createTripLimiter, async (req: Request, res: Response) => {
  const parsed = CreateTripRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const { name, currency, ownerName } = parsed.data;

  const tripId = newId();
  const memberId = newId();
  const sessionSecretHash = startSession(res, tripId, memberId);
  const result = await db.transaction(async (tx) => {
    // created_by holds the owner's member id; members.trip_id references trips, so the trip goes first.
    const [trip] = await tx
      .insert(trips)
      .values({
        id: tripId,
        name,
        currency,
        inviteToken: randomToken(),
        createdBy: memberId,
      })
      .returning();
    const [member] = await tx
      .insert(members)
      .values({
        id: memberId,
        tripId,
        displayName: ownerName,
        role: "owner",
        sessionSecretHash,
      })
      .returning();
    return { trip: trip as TripRow, member: member as MemberRow };
  });
  const body: CreateTripResponse = {
    trip: toTrip(result.trip),
    member: toMember(result.member),
  };
  res.status(201).json(body);
});

tripsRouter.get("/trips", async (req: Request, res: Response) => {
  const ids = sessionTripIds(req);
  if (ids.length === 0) return res.status(401).json({ error: "unauthorized" });
  const rows = await db.select().from(trips).where(inArray(trips.id, ids));
  const mine = [];
  for (const trip of rows) {
    const member = await memberFromCookies(req, trip.id);
    if (member) mine.push({ trip: toTrip(trip), member: toMember(member) });
  }
  res.json({ trips: mine });
});

tripsRouter.get(
  "/trips/:id",
  requireMember(),
  async (req: Request, res: Response) => {
    const member = req.member as MemberRow;
    const [trip] = await db
      .select()
      .from(trips)
      .where(eq(trips.id, member.tripId));
    if (!trip) return notFound(res);
    const list = await db
      .select()
      .from(members)
      .where(eq(members.tripId, trip.id));
    res.json({
      trip: toTrip(trip),
      member: toMember(member),
      members: list.map(toMember),
    });
  },
);

tripsRouter.patch(
  "/trips/:id",
  requireMember(),
  async (req: Request, res: Response) => {
    const parsed = UpdateTripRequestSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(res, parsed.error.issues);
    const member = req.member as MemberRow;
    if (parsed.data.currency !== undefined) {
      const [current] = await db
        .select({ currency: trips.currency })
        .from(trips)
        .where(eq(trips.id, member.tripId));
      if (current && current.currency !== parsed.data.currency) {
        if (member.role !== "owner")
          return res.status(403).json({ error: "forbidden" });
        const [row] = await db
          .select({ n: count() })
          .from(expenses)
          .where(eq(expenses.tripId, member.tripId));
        if ((row?.n ?? 0) > 0)
          return res.status(409).json({ error: "has_expenses" });
      }
    }
    const [trip] = await db
      .update(trips)
      .set(parsed.data)
      .where(eq(trips.id, member.tripId))
      .returning();
    if (!trip) return notFound(res);
    res.json({ trip: toTrip(trip) });
  },
);

tripsRouter.post(
  "/trips/:id/invite/rotate",
  requireMember(),
  async (req: Request, res: Response) => {
    const member = req.member as MemberRow;
    if (member.role !== "owner")
      return res.status(403).json({ error: "forbidden" });
    const [trip] = await db
      .update(trips)
      .set({ inviteToken: randomToken() })
      .where(eq(trips.id, member.tripId))
      .returning();
    if (!trip) return notFound(res);
    res.json({ trip: toTrip(trip) });
  },
);

tripsRouter.patch(
  "/trips/:id/lock",
  requireMember(),
  async (req: Request, res: Response) => {
    const actor = req.member as MemberRow;
    if (actor.role !== "owner")
      return res.status(403).json({ error: "forbidden" });
    const parsed = LockTripRequestSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(res, parsed.error.issues);
    const [trip] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(trips)
        .set({ lockedAt: parsed.data.locked ? new Date() : null })
        .where(eq(trips.id, actor.tripId))
        .returning();
      if (rows.length > 0)
        await recordActivity(tx, {
          tripId: actor.tripId,
          actorId: actor.id,
          actorName: actor.displayName,
          type: parsed.data.locked ? "trip.locked" : "trip.unlocked",
          data: {},
        });
      return rows;
    });
    if (!trip) return notFound(res);
    res.json({ trip: toTrip(trip) });
  },
);

tripsRouter.delete(
  "/trips/:id/members/:mid",
  requireMember(),
  async (req: Request, res: Response) => {
    const actor = req.member as MemberRow;
    const mid = req.params.mid as string;
    if (actor.role !== "owner" && actor.id !== mid)
      return res.status(403).json({ error: "forbidden" });
    const [target] = await db
      .select()
      .from(members)
      .where(
        and(
          eq(members.id, mid),
          eq(members.tripId, actor.tripId),
          isNull(members.removedAt),
        ),
      );
    if (!target) return notFound(res);
    if (target.role === "owner") {
      const [row] = await db
        .select({ n: count() })
        .from(members)
        .where(
          and(
            eq(members.tripId, actor.tripId),
            eq(members.role, "owner"),
            isNull(members.removedAt),
          ),
        );
      if ((row?.n ?? 0) <= 1)
        return res.status(409).json({ error: "owner_cannot_be_removed" });
    }
    await db.transaction(async (tx) => {
      await tx
        .update(members)
        .set({ removedAt: new Date() })
        .where(eq(members.id, target.id));
      await recordActivity(tx, {
        tripId: actor.tripId,
        actorId: actor.id,
        actorName: actor.displayName,
        type: actor.id === target.id ? "member.left" : "member.removed",
        data: { memberName: target.displayName },
      });
    });
    if (actor.id === target.id) clearSession(res, actor.tripId);
    res.status(204).end();
  },
);

// Intentionally unauthenticated: the person opening an invite link is not a member yet, so the
// invite screen cannot carry a session. The token is the credential (192 bits of randomness),
// the response is limited to the trip name and a head count, and every unknown or malformed
// token gets the same 404.
const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;

tripsRouter.get("/invites/:token", async (req: Request, res: Response) => {
  if (!INVITE_TOKEN_PATTERN.test(req.params.token as string)) return notFound(res);
  const [trip] = await db
    .select()
    .from(trips)
    .where(eq(trips.inviteToken, req.params.token as string));
  if (!trip) return notFound(res);
  const [row] = await db
    .select({ n: count() })
    .from(members)
    .where(and(eq(members.tripId, trip.id), isNull(members.removedAt)));
  const body: InviteInfo = { tripName: trip.name, memberCount: row?.n ?? 0 };
  res.json(body);
});

tripsRouter.post(
  "/invites/:token/join",
  async (req: Request, res: Response) => {
    const parsed = JoinTripRequestSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(res, parsed.error.issues);
    const [trip] = await db
      .select()
      .from(trips)
      .where(eq(trips.inviteToken, req.params.token as string));
    if (!trip) return notFound(res);
    const memberId = newId();
    const sessionSecretHash = startSession(res, trip.id, memberId);
    const [member] = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(members)
        .values({
          id: memberId,
          tripId: trip.id,
          displayName: parsed.data.displayName,
          role: "member",
          sessionSecretHash,
        })
        .returning();
      await recordActivity(tx, {
        tripId: trip.id,
        actorId: memberId,
        actorName: parsed.data.displayName,
        type: "member.joined",
        data: { memberName: parsed.data.displayName },
      });
      return rows;
    });
    const body: JoinTripResponse = {
      trip: toTrip(trip),
      member: toMember(member as MemberRow),
    };
    res.status(201).json(body);
  },
);
