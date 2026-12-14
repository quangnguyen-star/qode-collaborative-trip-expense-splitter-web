/** A single payment that moves `amount` cents from member `from` to member `to`. */
export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/** Code-unit ordering (same as the default sort), locale-independent. */
function compareIds(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

/**
 * Reduce net balances (positive = is owed, negative = owes, integer cents) to
 * a short list of transfers. Greedily pairs the largest creditor with the
 * largest debtor, which settles at least one member per transfer, so the
 * result has at most n-1 transfers. Ties break by member id for determinism.
 */
export function simplifyDebts(net: Record<string, number>): Transfer[] {
  const creditors: { id: string; amount: number }[] = [];
  const debtors: { id: string; amount: number }[] = [];
  for (const id of Object.keys(net).sort(compareIds)) {
    const balance = net[id];
    if (balance > 0) creditors.push({ id, amount: balance });
    else if (balance < 0) debtors.push({ id, amount: -balance });
  }

  const byLargest = (a: { amount: number }, b: { amount: number }) =>
    b.amount - a.amount;
  const transfers: Transfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byLargest);
    debtors.sort(byLargest);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);
    transfers.push({ from: debtor.id, to: creditor.id, amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }
  return transfers;
}

/**
 * Split `amount` cents equally across `memberIds`. Remainder cents go one each
 * to the first members in sorted-id order, so the result is deterministic.
 */
export function splitEqual(
  amount: number,
  memberIds: string[],
): Record<string, number> {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error("amount must be a non-negative integer number of cents");
  }
  const ids = [...new Set(memberIds)].sort(compareIds);
  if (ids.length === 0) throw new Error("at least one member is required");

  const base = Math.floor(amount / ids.length);
  const remainder = amount - base * ids.length;
  const shares: Record<string, number> = {};
  ids.forEach((id, i) => {
    shares[id] = base + (i < remainder ? 1 : 0);
  });
  return shares;
}

/** Validate explicit per-member shares (cents) and check they sum to `amount`. */
export function splitExact(
  amount: number,
  shares: Record<string, number>,
): Record<string, number> {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error("amount must be a non-negative integer number of cents");
  }
  const ids = Object.keys(shares);
  if (ids.length === 0) throw new Error("at least one share is required");

  let total = 0;
  for (const id of ids) {
    const share = shares[id];
    if (!Number.isInteger(share) || share < 0) {
      throw new Error(`share for ${id} must be a non-negative integer`);
    }
    total += share;
  }
  if (total !== amount) {
    throw new Error(`shares sum to ${total}, expected ${amount}`);
  }
  return { ...shares };
}
