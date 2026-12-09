import {
  CreateItemRequestSchema,
  ItemLinkInputSchema,
  UpdateItemRequestSchema,
  VoteRequestSchema,
  type Item,
} from "@scaffold/shared";
import { db, itemLinks, items, votes } from "@scaffold/db";
import { and, asc, eq, inArray } from "drizzle-orm";
import { Router, type NextFunction, type Request, type Response } from "express";
import { newId, requireMember } from "../auth";
import type { SessionMember } from "../auth";

type ItemRow = typeof items.$inferSelect;
type LinkRow = typeof itemLinks.$inferSelect;

const notFound = (res: Response) => res.status(404).json({ error: "not_found" });
const badRequest = (res: Response, issues: unknown) => res.status(400).json({ error: "invalid_request", issues });

const toLink = (l: LinkRow) => ({ id: l.id, itemId: l.itemId, url: l.url, label: l.label });

function toItem(row: ItemRow, links: LinkRow[], itemVotes: { memberId: string; value: number }[], me: string): Item {
  const mine = itemVotes.find((v) => v.memberId === me)?.value;
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    links: links.map(toLink),
    upCount: itemVotes.filter((v) => v.value === 1).length,
    downCount: itemVotes.filter((v) => v.value === -1).length,
    myVote: mine === 1 ? 1 : mine === -1 ? -1 : 0,
  };
}

async function loadItems(rows: ItemRow[], me: string): Promise<Item[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [links, allVotes] = await Promise.all([
    db.select().from(itemLinks).where(inArray(itemLinks.itemId, ids)),
    db.select().from(votes).where(inArray(votes.itemId, ids)),
  ]);
  return rows.map((r) =>
    toItem(
      r,
      links.filter((l) => l.itemId === r.id),
      allVotes.filter((v) => v.itemId === r.id),
      me,
    ),
  );
}

/**
 * Guards /items/:iid/** routes: resolves the item's trip, then applies the same
 * session check as /trips/:id/** so a member of another trip gets 403.
 */
async function requireItemMember(req: Request, res: Response, next: NextFunction) {
  const [item] = await db.select().from(items).where(eq(items.id, req.params.iid as string));
  if (!item) return notFound(res);
  req.params.tripId = item.tripId;
  return requireMember("tripId")(req, res, next);
}

export const itemsRouter = Router();

itemsRouter.get("/trips/:id/items", requireMember(), async (req: Request, res: Response) => {
  const member = req.member as SessionMember;
  const rows = await db
    .select()
    .from(items)
    .where(eq(items.tripId, member.tripId))
    .orderBy(asc(items.dayDate), asc(items.position), asc(items.createdAt));
  res.json({ items: await loadItems(rows, member.id) });
});

itemsRouter.post("/trips/:id/items", requireMember(), async (req: Request, res: Response) => {
  const parsed = CreateItemRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const member = req.member as SessionMember;
  const { links, ...fields } = parsed.data;
  const id = newId();
  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(items)
      .values({
        id,
        tripId: member.tripId,
        kind: fields.kind,
        title: fields.title,
        notes: fields.notes ?? null,
        dayDate: fields.dayDate ?? null,
        createdBy: member.id,
      })
      .returning();
    if (links?.length) {
      await tx
        .insert(itemLinks)
        .values(links.map((l) => ({ id: newId(), itemId: id, url: l.url, label: l.label ?? null })));
    }
    return created as ItemRow;
  });
  const [item] = await loadItems([row], member.id);
  res.status(201).json({ item });
});

itemsRouter.patch("/trips/:id/items/:iid", requireMember(), async (req: Request, res: Response) => {
  const parsed = UpdateItemRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const member = req.member as SessionMember;
  const { kind, title, notes, dayDate, status, position } = parsed.data;
  const fields = Object.fromEntries(
    Object.entries({ kind, title, notes, dayDate, status, position }).filter(([, v]) => v !== undefined),
  );
  const where = and(eq(items.id, req.params.iid as string), eq(items.tripId, member.tripId));
  const [existing] = await db.select().from(items).where(where);
  if (!existing) return notFound(res);
  const [row] = Object.keys(fields).length ? await db.update(items).set(fields).where(where).returning() : [existing];
  const [item] = await loadItems([row as ItemRow], member.id);
  res.json({ item });
});

itemsRouter.delete("/trips/:id/items/:iid", requireMember(), async (req: Request, res: Response) => {
  const member = req.member as SessionMember;
  const [existing] = await db
    .select()
    .from(items)
    .where(and(eq(items.id, req.params.iid as string), eq(items.tripId, member.tripId)));
  if (!existing) return notFound(res);
  if (member.role !== "owner" && existing.createdBy !== member.id) return res.status(403).json({ error: "forbidden" });
  await db.delete(items).where(eq(items.id, existing.id));
  res.status(204).end();
});

itemsRouter.post("/items/:iid/links", requireItemMember, async (req: Request, res: Response) => {
  const parsed = ItemLinkInputSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const [link] = await db
    .insert(itemLinks)
    .values({ id: newId(), itemId: req.params.iid as string, url: parsed.data.url, label: parsed.data.label ?? null })
    .returning();
  res.status(201).json({ link: toLink(link as LinkRow) });
});

itemsRouter.delete("/items/:iid/links/:lid", requireItemMember, async (req: Request, res: Response) => {
  const deleted = await db
    .delete(itemLinks)
    .where(and(eq(itemLinks.id, req.params.lid as string), eq(itemLinks.itemId, req.params.iid as string)))
    .returning();
  if (deleted.length === 0) return notFound(res);
  res.status(204).end();
});

itemsRouter.put("/items/:iid/vote", requireItemMember, async (req: Request, res: Response) => {
  const parsed = VoteRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const member = req.member as SessionMember;
  const itemId = req.params.iid as string;
  const { value } = parsed.data;
  if (value === 0) {
    await db.delete(votes).where(and(eq(votes.itemId, itemId), eq(votes.memberId, member.id)));
  } else {
    await db
      .insert(votes)
      .values({ itemId, memberId: member.id, value })
      .onConflictDoUpdate({ target: [votes.itemId, votes.memberId], set: { value } });
  }
  const [row] = await db.select().from(items).where(eq(items.id, itemId));
  const [item] = await loadItems([row as ItemRow], member.id);
  res.json({ item });
});
