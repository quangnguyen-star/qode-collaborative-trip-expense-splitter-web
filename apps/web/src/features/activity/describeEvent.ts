import type { ActivityEvent } from "@scaffold/shared";
import { minorToMajor } from "@/features/expenses/money";
import { formatMoney } from "@/lib/format";

// One readable sentence per event, e.g. "Ana added Dinner - EUR 50.00 -> $54.00".
export function describeEvent(event: ActivityEvent, tripCurrency: string): string {
  const who = event.actorName;
  switch (event.type) {
    case "expense.created":
    case "expense.updated":
    case "expense.deleted": {
      const { description, amountCents, currency, originalAmountCents } = event.data;
      const base = formatMoney(minorToMajor(amountCents, tripCurrency), { currency: tripCurrency, decimals: 2 });
      const amount =
        originalAmountCents !== null && currency !== tripCurrency
          ? `${currency} ${minorToMajor(originalAmountCents, currency).toFixed(2)} -> ${base}`
          : base;
      const verb = event.type === "expense.created" ? "added" : event.type === "expense.updated" ? "edited" : "deleted";
      return `${who} ${verb} ${description} - ${amount}`;
    }
    case "member.joined":
      return `${event.data.memberName} joined the trip`;
    case "member.left":
      return `${event.data.memberName} left the trip`;
    case "member.removed":
      return `${who} removed ${event.data.memberName} from the trip`;
    case "payment.created": {
      const { fromName, toName, amountCents } = event.data;
      const amount = formatMoney(minorToMajor(amountCents, tripCurrency), { currency: tripCurrency, decimals: 2 });
      return `${fromName} paid ${toName} ${amount}`;
    }
    case "trip.locked":
      return `${who} locked the trip`;
    case "trip.unlocked":
      return `${who} unlocked the trip`;
  }
}
