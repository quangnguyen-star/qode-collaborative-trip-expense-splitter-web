import { ActivityTypeSchema, type ActivityPage } from "@scaffold/shared";
import { activityEvents, db } from "@scaffold/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireMember } from "../auth";

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  cursor: z.string().min(1).max(200).optional(),
});

/** Cursors carry the full-precision timestamp text and id of the last row served. */
const encodeCursor = (createdAt: string, id: string) =>
  Buffer.from(JSON.stringify([createdAt, id])).toString("base64url");

function decodeCursor(cursor: string): [string, string] | null {
  try {
    const parsed = z
      .tuple([z.string().datetime({ offset: true, precision: 6 }), z.string()])
      .safeParse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const activityRouter = Router();

activityRouter.get(
  "/trips/:id/activity",
  requireMember(),
  async (req: Request, res: Response) => {
    const parsed = QuerySchema.safeParse(req.query);
    if (!parsed.success)
      return res.status(400).json({ error: "invalid_request", issues: parsed.error.issues });
    const { limit, cursor } = parsed.data;
    const tripId = (req.member as { tripId: string }).tripId;

    let after;
    if (cursor !== undefined) {
      const decoded = decodeCursor(cursor);
      if (!decoded) return res.status(400).json({ error: "invalid_cursor" });
      after = sql`(${activityEvents.createdAt}, ${activityEvents.id}) < (${decoded[0]}::timestamptz, ${decoded[1]})`;
    }

    const rows = await db
      .select({
        id: activityEvents.id,
        actorId: activityEvents.actorId,
        actorName: activityEvents.actorName,
        type: activityEvents.type,
        data: activityEvents.data,
        createdAt: activityEvents.createdAt,
        createdAtIso: sql<string>`to_char(${activityEvents.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(activityEvents)
      .where(and(eq(activityEvents.tripId, tripId), after))
      .orderBy(desc(activityEvents.createdAt), desc(activityEvents.id))
      .limit(limit + 1);

    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    const body = {
      events: page.map((r) => ({
        id: r.id,
        actorId: r.actorId,
        actorName: r.actorName,
        type: ActivityTypeSchema.parse(r.type),
        data: r.data,
        createdAt: r.createdAt.toISOString(),
      })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.createdAtIso, last.id) : null,
    } as ActivityPage;
    res.json(body);
  },
);
