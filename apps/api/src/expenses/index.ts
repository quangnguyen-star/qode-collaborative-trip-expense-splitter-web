import {
  CreateExpenseRequestSchema,
  CreatePaymentRequestSchema,
  simplifyDebts,
  splitEqual,
  splitExact,
  type Balances,
  type Expense,
  type Payment,
} from "@scaffold/shared";
import { db, expenseShares, expenses, members, payments } from "@scaffold/db";
import { and, eq, inArray } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { memberFromCookies, newId, requireMember, sessionTripIds } from "../auth";

type MemberRow = typeof members.$inferSelect;
type ExpenseRow = typeof expenses.$inferSelect;
type ShareRow = typeof expenseShares.$inferSelect;
type PaymentRow = typeof payments.$inferSelect;

const toExpense = (e: ExpenseRow, shares: ShareRow[]): Expense => ({
  id: e.id,
  tripId: e.tripId,
  description: e.description,
  amountCents: e.amountCents,
  paidBy: e.paidBy,
  splitMode: e.splitMode,
  createdBy: e.createdBy,
  createdAt: e.createdAt.toISOString(),
  shares: shares.filter((s) => s.expenseId === e.id).map((s) => ({ memberId: s.memberId, shareCents: s.shareCents })),
});

const toPayment = (p: PaymentRow): Payment => ({
  id: p.id,
  tripId: p.tripId,
  fromMember: p.fromMember,
  toMember: p.toMember,
  amountCents: p.amountCents,
  createdAt: p.createdAt.toISOString(),
});

const badRequest = (res: Response, issues: unknown) => res.status(400).json({ error: "invalid_request", issues });

async function allBelongToTrip(tripId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.tripId, tripId), inArray(members.id, unique)));
  return rows.length === unique.length;
}

async function sharesFor(expenseIds: string[]) {
  if (expenseIds.length === 0) return [];
  return db.select().from(expenseShares).where(inArray(expenseShares.expenseId, expenseIds));
}

export const expensesRouter = Router();

expensesRouter.get("/trips/:id/expenses", requireMember(), async (req: Request, res: Response) => {
  const actor = req.member as MemberRow;
  const rows = await db.select().from(expenses).where(eq(expenses.tripId, actor.tripId));
  const shares = await sharesFor(rows.map((r) => r.id));
  const list = rows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((e) => toExpense(e, shares));
  res.json({ expenses: list });
});

expensesRouter.post("/trips/:id/expenses", requireMember(), async (req: Request, res: Response) => {
  const actor = req.member as MemberRow;
  const parsed = CreateExpenseRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const { description, amountCents, paidBy, splitMode, shares } = parsed.data;

  const shareIds = shares.map((s) => s.memberId);
  if (new Set(shareIds).size !== shareIds.length) return badRequest(res, "duplicate share members");
  if (!(await allBelongToTrip(actor.tripId, [paidBy, ...shareIds]))) {
    return badRequest(res, "members must belong to the trip");
  }

  let resolved: Record<string, number>;
  try {
    resolved =
      splitMode === "equal"
        ? splitEqual(amountCents, shareIds)
        : splitExact(amountCents, Object.fromEntries(shares.map((s) => [s.memberId, s.shareCents])));
  } catch (err) {
    return badRequest(res, (err as Error).message);
  }

  const id = newId();
  const shareRows = Object.entries(resolved).map(([memberId, shareCents]) => ({ expenseId: id, memberId, shareCents }));
  const expense = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(expenses)
      .values({ id, tripId: actor.tripId, description, amountCents, paidBy, splitMode, createdBy: actor.id })
      .returning();
    const inserted = await tx.insert(expenseShares).values(shareRows).returning();
    return toExpense(row as ExpenseRow, inserted);
  });
  res.status(201).json({ expense });
});

expensesRouter.delete("/expenses/:eid", async (req: Request, res: Response) => {
  const eid = req.params.eid as string;
  if (sessionTripIds(req).length === 0) return res.status(401).json({ error: "unauthorized" });
  const [expense] = await db.select().from(expenses).where(eq(expenses.id, eid));
  if (!expense) return res.status(404).json({ error: "not_found" });
  const actor = await memberFromCookies(req, expense.tripId);
  if (!actor || (actor.role !== "owner" && actor.id !== expense.createdBy)) {
    return res.status(403).json({ error: "forbidden" });
  }
  await db.delete(expenses).where(eq(expenses.id, expense.id));
  res.status(204).end();
});

expensesRouter.post("/trips/:id/payments", requireMember(), async (req: Request, res: Response) => {
  const actor = req.member as MemberRow;
  const parsed = CreatePaymentRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const { fromMember, toMember, amountCents } = parsed.data;
  if (fromMember === toMember) return badRequest(res, "payer and payee must differ");
  if (!(await allBelongToTrip(actor.tripId, [fromMember, toMember]))) {
    return badRequest(res, "members must belong to the trip");
  }
  const [row] = await db
    .insert(payments)
    .values({ id: newId(), tripId: actor.tripId, fromMember, toMember, amountCents })
    .returning();
  res.status(201).json({ payment: toPayment(row as PaymentRow) });
});

expensesRouter.get("/trips/:id/balances", requireMember(), async (req: Request, res: Response) => {
  const actor = req.member as MemberRow;
  const tripMembers = await db.select({ id: members.id }).from(members).where(eq(members.tripId, actor.tripId));
  const expenseRows = await db.select().from(expenses).where(eq(expenses.tripId, actor.tripId));
  const shareRows = await sharesFor(expenseRows.map((e) => e.id));
  const paymentRows = await db.select().from(payments).where(eq(payments.tripId, actor.tripId));

  const net: Record<string, number> = Object.fromEntries(tripMembers.map((m) => [m.id, 0]));
  const add = (id: string, cents: number) => {
    net[id] = (net[id] ?? 0) + cents;
  };
  for (const e of expenseRows) add(e.paidBy, e.amountCents);
  for (const s of shareRows) add(s.memberId, -s.shareCents);
  // A payment from A to B settles debt: A owes less, B is owed less.
  for (const p of paymentRows) {
    add(p.fromMember, p.amountCents);
    add(p.toMember, -p.amountCents);
  }

  const transfers = simplifyDebts(net).map((t) => ({ from: t.from, to: t.to, amountCents: t.amount }));
  const body: Balances = { net, transfers };
  res.json(body);
});
