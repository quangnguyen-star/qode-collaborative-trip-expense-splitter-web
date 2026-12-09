import {
  CreateExpenseRequestSchema,
  CreatePaymentRequestSchema,
  UpdateExpenseRequestSchema,
  allocateProportional,
  convertMinor,
  parseRate,
  simplifyDebts,
  splitEqual,
  splitExact,
  type Balances,
  type ExpenseWithPermission,
  type Payment,
  formatRate,
} from "@scaffold/shared";
import {
  db,
  expenseShares,
  expenses,
  fxRates,
  members,
  payments,
  trips,
} from "@scaffold/db";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import {
  memberFromCookies,
  newId,
  requireMember,
  sessionTripIds,
} from "../auth";
import { recordActivity } from "../activity/record";
import { deleteObjectQuietly, receiptKeyOf } from "../storage";

type MemberRow = typeof members.$inferSelect;
type ExpenseRow = typeof expenses.$inferSelect;
type ShareRow = typeof expenseShares.$inferSelect;
type PaymentRow = typeof payments.$inferSelect;

const toExpense = (
  e: ExpenseRow,
  shares: ShareRow[],
  canEdit: boolean,
  baseCurrency: string,
): ExpenseWithPermission => ({
  id: e.id,
  tripId: e.tripId,
  description: e.description,
  amountCents: e.amountCents,
  currency: e.currency || baseCurrency,
  originalAmountCents: e.originalAmountCents ?? e.amountCents,
  fxRate: formatRate(e.fxRateMicros),
  baseCurrency,
  receipt:
    e.receiptName && e.receiptMime && e.receiptSize != null
      ? { name: e.receiptName, mime: e.receiptMime, size: e.receiptSize }
      : null,
  paidBy: e.paidBy,
  splitMode: e.splitMode,
  createdBy: e.createdBy,
  createdAt: e.createdAt.toISOString(),
  updatedAt: e.updatedAt?.toISOString() ?? null,
  updatedBy: e.updatedBy,
  canEdit,
  shares: shares
    .filter((s) => s.expenseId === e.id)
    .map((s) => ({ memberId: s.memberId, shareCents: s.shareCents })),
});

const expenseData = (e: ExpenseRow, baseCurrency: string) => ({
  description: e.description,
  amountCents: e.amountCents,
  currency: e.currency || baseCurrency,
  originalAmountCents: e.originalAmountCents,
});

const toPayment = (p: PaymentRow): Payment => ({
  id: p.id,
  tripId: p.tripId,
  fromMember: p.fromMember,
  toMember: p.toMember,
  amountCents: p.amountCents,
  createdAt: p.createdAt.toISOString(),
});

const badRequest = (res: Response, issues: unknown) =>
  res.status(400).json({ error: "invalid_request", issues });

/** Payments may involve removed members (to settle up); `activeOnly` is for new splits and payers. */
async function allBelongToTrip(
  tripId: string,
  ids: string[],
  activeOnly = false,
) {
  const unique = [...new Set(ids)];
  const rows = await db
    .select({ id: members.id })
    .from(members)
    .where(
      and(
        eq(members.tripId, tripId),
        inArray(members.id, unique),
        activeOnly ? isNull(members.removedAt) : undefined,
      ),
    );
  return rows.length === unique.length;
}

async function isLocked(tripId: string) {
  const [trip] = await db
    .select({ lockedAt: trips.lockedAt })
    .from(trips)
    .where(eq(trips.id, tripId));
  return trip?.lockedAt != null;
}

async function tripCurrency(tripId: string) {
  const [trip] = await db
    .select({ currency: trips.currency })
    .from(trips)
    .where(eq(trips.id, tripId));
  return trip?.currency ?? "";
}

const BASE_RATE_MICROS = 1_000_000;

class FxError extends Error {}

/** Rate for `currency` -> `base`: 1 when equal, else the supplied rate, else the fx_rates table. */
async function resolveRate(
  currency: string,
  base: string,
  fxRate: string | undefined,
) {
  if (currency === base) return BASE_RATE_MICROS;
  if (fxRate !== undefined) return Number(parseRate(fxRate));
  const [row] = await db
    .select({ rateMicros: fxRates.rateMicros })
    .from(fxRates)
    .where(
      and(eq(fxRates.fromCurrency, currency), eq(fxRates.toCurrency, base)),
    );
  if (!row) throw new FxError("fx_rate_required");
  return row.rateMicros;
}

/**
 * Splits a converted amount. Equal splits run in base cents; exact shares arrive in the original
 * currency, must sum to it, and are scaled to the base amount by largest remainder.
 */
function allocateShares(
  mode: "equal" | "exact",
  originalCents: number,
  baseCents: number,
  sameCurrency: boolean,
  input: { memberId: string; shareCents: number }[],
) {
  const ids = input.map((s) => s.memberId);
  if (mode === "equal") return splitEqual(baseCents, ids);
  const weights = Object.fromEntries(input.map((s) => [s.memberId, s.shareCents]));
  if (sameCurrency) return splitExact(baseCents, weights);
  splitExact(originalCents, weights);
  const parts = allocateProportional(
    baseCents,
    input.map((s) => s.shareCents),
  );
  return Object.fromEntries(ids.map((id, i) => [id, parts[i] as number]));
}

const canEditExpense = (actor: MemberRow, e: ExpenseRow, locked: boolean) =>
  actor.role === "owner" || (actor.id === e.createdBy && !locked);

const tripLocked = (res: Response) =>
  res.status(409).json({ error: "trip_locked" });

/** Resolves the caller for an /expenses/:eid route and enforces the creator-or-organizer matrix. */
export async function loadEditable(req: Request, res: Response) {
  if (sessionTripIds(req).length === 0) {
    res.status(401).json({ error: "unauthorized" });
    return null;
  }
  const [expense] = await db
    .select()
    .from(expenses)
    .where(eq(expenses.id, req.params.eid as string));
  if (!expense) {
    res.status(404).json({ error: "not_found" });
    return null;
  }
  const actor = await memberFromCookies(req, expense.tripId);
  if (!actor || (actor.role !== "owner" && actor.id !== expense.createdBy)) {
    res.status(403).json({ error: "forbidden" });
    return null;
  }
  if (!canEditExpense(actor, expense, await isLocked(expense.tripId))) {
    tripLocked(res);
    return null;
  }
  return { actor, expense };
}

async function sharesFor(expenseIds: string[]) {
  if (expenseIds.length === 0) return [];
  return db
    .select()
    .from(expenseShares)
    .where(inArray(expenseShares.expenseId, expenseIds));
}

export const expensesRouter = Router();

expensesRouter.get(
  "/trips/:id/expenses",
  requireMember(),
  async (req: Request, res: Response) => {
    const actor = req.member as MemberRow;
    const rows = await db
      .select()
      .from(expenses)
      .where(eq(expenses.tripId, actor.tripId));
    const shares = await sharesFor(rows.map((r) => r.id));
    const locked = await isLocked(actor.tripId);
    const baseCurrency = await tripCurrency(actor.tripId);
    const list = rows
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((e) =>
        toExpense(e, shares, canEditExpense(actor, e, locked), baseCurrency),
      );
    res.json({ expenses: list });
  },
);

expensesRouter.post(
  "/trips/:id/expenses",
  requireMember(),
  async (req: Request, res: Response) => {
    const actor = req.member as MemberRow;
    if (await isLocked(actor.tripId)) return tripLocked(res);
    const parsed = CreateExpenseRequestSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(res, parsed.error.issues);
    const { description, paidBy, splitMode, shares } = parsed.data;
    const originalAmountCents = parsed.data.amountCents;
    const baseCurrency = await tripCurrency(actor.tripId);
    const currency = parsed.data.currency ?? baseCurrency;

    const shareIds = shares.map((s) => s.memberId);
    if (new Set(shareIds).size !== shareIds.length)
      return badRequest(res, "duplicate share members");
    if (!(await allBelongToTrip(actor.tripId, [paidBy, ...shareIds], true))) {
      return badRequest(res, "members must belong to the trip");
    }

    let resolved: Record<string, number>;
    let fxRateMicros: number;
    let amountCents: number;
    try {
      fxRateMicros = await resolveRate(currency, baseCurrency, parsed.data.fxRate);
      amountCents = convertMinor(
        originalAmountCents,
        fxRateMicros,
        currency,
        baseCurrency,
      );
      if (amountCents <= 0) return badRequest(res, "converted amount is zero");
      resolved = allocateShares(
        splitMode,
        originalAmountCents,
        amountCents,
        currency === baseCurrency,
        shares,
      );
    } catch (err) {
      if (err instanceof FxError)
        return res.status(400).json({ error: "fx_rate_required" });
      return badRequest(res, (err as Error).message);
    }

    const id = newId();
    const shareRows = Object.entries(resolved).map(
      ([memberId, shareCents]) => ({ expenseId: id, memberId, shareCents }),
    );
    const expense = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(expenses)
        .values({
          id,
          tripId: actor.tripId,
          description,
          amountCents,
          currency,
          originalAmountCents,
          fxRateMicros,
          paidBy,
          splitMode,
          createdBy: actor.id,
        })
        .returning();
      const inserted = await tx
        .insert(expenseShares)
        .values(shareRows)
        .returning();
      await recordActivity(tx, {
        tripId: actor.tripId,
        actorId: actor.id,
        actorName: actor.displayName,
        type: "expense.created",
        data: expenseData(row as ExpenseRow, baseCurrency),
      });
      return toExpense(
        row as ExpenseRow,
        inserted,
        true,
        baseCurrency,
      );
    });
    res.status(201).json({ expense });
  },
);

expensesRouter.patch("/expenses/:eid", async (req: Request, res: Response) => {
  const ctx = await loadEditable(req, res);
  if (!ctx) return;
  const { actor, expense } = ctx;
  const parsed = UpdateExpenseRequestSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues);
  const patch = parsed.data;

  const existing = await sharesFor([expense.id]);
  const description = patch.description ?? expense.description;
  const baseCurrency = await tripCurrency(expense.tripId);
  const oldCurrency = expense.currency || baseCurrency;
  const currency = patch.currency ?? oldCurrency;
  const originalAmountCents =
    patch.amountCents ?? expense.originalAmountCents ?? expense.amountCents;
  const paidBy = patch.paidBy ?? expense.paidBy;
  const splitMode = patch.splitMode ?? expense.splitMode;

  const newIds = [
    ...(patch.paidBy ? [patch.paidBy] : []),
    ...(patch.shares?.map((s) => s.memberId) ?? []),
  ];
  if (
    patch.shares &&
    new Set(newIds.slice(patch.paidBy ? 1 : 0)).size !== patch.shares.length
  ) {
    return badRequest(res, "duplicate share members");
  }
  if (
    newIds.length > 0 &&
    !(await allBelongToTrip(expense.tripId, newIds, true))
  ) {
    return badRequest(res, "members must belong to the trip");
  }

  // Without new shares the existing participants are kept (they may include removed members).
  const reconvert =
    patch.amountCents !== undefined ||
    patch.currency !== undefined ||
    patch.fxRate !== undefined;
  const recompute =
    reconvert ||
    patch.shares !== undefined ||
    patch.splitMode !== undefined;
  let resolved: Record<string, number> | null = null;
  let fxRateMicros = expense.fxRateMicros;
  let amountCents = expense.amountCents;
  if (recompute) {
    try {
      if (patch.currency !== undefined && currency !== oldCurrency) {
        fxRateMicros = await resolveRate(currency, baseCurrency, patch.fxRate);
      } else if (patch.fxRate !== undefined) {
        fxRateMicros = await resolveRate(currency, baseCurrency, patch.fxRate);
      } else if (currency === baseCurrency) {
        fxRateMicros = BASE_RATE_MICROS;
      }
      if (reconvert) {
        amountCents = convertMinor(
          originalAmountCents,
          fxRateMicros,
          currency,
          baseCurrency,
        );
        if (amountCents <= 0)
          return badRequest(res, "converted amount is zero");
      }
      if (patch.shares) {
        resolved = allocateShares(
          splitMode,
          originalAmountCents,
          amountCents,
          currency === baseCurrency,
          patch.shares,
        );
      } else if (currency === baseCurrency || splitMode === "equal") {
        resolved = allocateShares(
          splitMode,
          originalAmountCents,
          amountCents,
          true,
          existing,
        );
      } else {
        // Kept participants hold base-currency shares: scale them to the new base amount.
        const parts = allocateProportional(
          amountCents,
          existing.map((s) => s.shareCents),
        );
        resolved = Object.fromEntries(
          existing.map((s, i) => [s.memberId, parts[i] as number]),
        );
      }
    } catch (err) {
      if (err instanceof FxError)
        return res.status(400).json({ error: "fx_rate_required" });
      return badRequest(res, (err as Error).message);
    }
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(expenses)
      .set({
        description,
        amountCents,
        currency,
        originalAmountCents,
        fxRateMicros,
        paidBy,
        splitMode,
        updatedAt: new Date(),
        updatedBy: actor.id,
      })
      .where(eq(expenses.id, expense.id))
      .returning();
    let shareRows = existing;
    if (resolved) {
      await tx
        .delete(expenseShares)
        .where(eq(expenseShares.expenseId, expense.id));
      shareRows = await tx
        .insert(expenseShares)
        .values(
          Object.entries(resolved).map(([memberId, shareCents]) => ({
            expenseId: expense.id,
            memberId,
            shareCents,
          })),
        )
        .returning();
    }
    await recordActivity(tx, {
      tripId: expense.tripId,
      actorId: actor.id,
      actorName: actor.displayName,
      type: "expense.updated",
      data: expenseData(row as ExpenseRow, baseCurrency),
    });
    return toExpense(
      row as ExpenseRow,
      shareRows,
      true,
      baseCurrency,
    );
  });
  res.json({ expense: updated });
});

expensesRouter.delete("/expenses/:eid", async (req: Request, res: Response) => {
  const ctx = await loadEditable(req, res);
  if (!ctx) return;
  const receiptKey = await receiptKeyOf(ctx.expense.id);
  const baseCurrency = await tripCurrency(ctx.expense.tripId);
  await db.transaction(async (tx) => {
    await tx.delete(expenses).where(eq(expenses.id, ctx.expense.id));
    await recordActivity(tx, {
      tripId: ctx.expense.tripId,
      actorId: ctx.actor.id,
      actorName: ctx.actor.displayName,
      type: "expense.deleted",
      data: expenseData(ctx.expense, baseCurrency),
    });
  });
  await deleteObjectQuietly(receiptKey);
  res.status(204).end();
});

expensesRouter.post(
  "/trips/:id/payments",
  requireMember(),
  async (req: Request, res: Response) => {
    const actor = req.member as MemberRow;
    const parsed = CreatePaymentRequestSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(res, parsed.error.issues);
    const { fromMember, toMember, amountCents } = parsed.data;
    if (fromMember === toMember)
      return badRequest(res, "payer and payee must differ");
    if (!(await allBelongToTrip(actor.tripId, [fromMember, toMember]))) {
      return badRequest(res, "members must belong to the trip");
    }
    const names = await db
      .select({ id: members.id, displayName: members.displayName })
      .from(members)
      .where(inArray(members.id, [fromMember, toMember]));
    const nameOf = (id: string) => names.find((m) => m.id === id)?.displayName ?? "";
    const row = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(payments)
        .values({
          id: newId(),
          tripId: actor.tripId,
          fromMember,
          toMember,
          amountCents,
        })
        .returning();
      await recordActivity(tx, {
        tripId: actor.tripId,
        actorId: actor.id,
        actorName: actor.displayName,
        type: "payment.created",
        data: { fromName: nameOf(fromMember), toName: nameOf(toMember), amountCents },
      });
      return inserted;
    });
    res.status(201).json({ payment: toPayment(row as PaymentRow) });
  },
);

expensesRouter.get(
  "/trips/:id/balances",
  requireMember(),
  async (req: Request, res: Response) => {
    const actor = req.member as MemberRow;
    const tripMembers = await db
      .select({ id: members.id })
      .from(members)
      .where(eq(members.tripId, actor.tripId));
    const expenseRows = await db
      .select()
      .from(expenses)
      .where(eq(expenses.tripId, actor.tripId));
    const shareRows = await sharesFor(expenseRows.map((e) => e.id));
    const paymentRows = await db
      .select()
      .from(payments)
      .where(eq(payments.tripId, actor.tripId));

    const net: Record<string, number> = Object.fromEntries(
      tripMembers.map((m) => [m.id, 0]),
    );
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

    const transfers = simplifyDebts(net).map((t) => ({
      from: t.from,
      to: t.to,
      amountCents: t.amount,
    }));
    const body: Balances = { net, transfers };
    res.json(body);
  },
);
