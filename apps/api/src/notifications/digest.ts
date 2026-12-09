import type { ActivityType } from "@scaffold/shared";

export type DigestEvent = {
  actorName: string;
  type: string;
  data: Record<string, unknown>;
  createdAt: Date;
};

export type DigestInput = {
  tripId: string;
  tripName: string;
  tripCurrency: string;
  events: DigestEvent[];
  /** Base URL of the web app (FLEET_APP_URL); no link line when empty. */
  appUrl?: string;
};

const money = (cents: unknown, currency: string) =>
  `${(Number(cents) / 100).toFixed(2)} ${currency}`.trim();

const stamp = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;

function expenseLabel(data: Record<string, unknown>, tripCurrency: string): string {
  const currency = (data.currency as string) || tripCurrency;
  const original = data.originalAmountCents;
  const amount =
    original !== null && original !== undefined
      ? money(original, currency)
      : money(data.amountCents, tripCurrency);
  return `"${String(data.description ?? "")}" (${amount})`;
}

/** One sentence naming who did what; the actor is the subject. */
export function describeEvent(e: DigestEvent, tripCurrency: string): string {
  const who = e.actorName;
  const type = e.type as ActivityType;
  const d = e.data;
  switch (type) {
    case "expense.created":
      return `${who} added the expense ${expenseLabel(d, tripCurrency)}`;
    case "expense.updated":
      return `${who} edited the expense ${expenseLabel(d, tripCurrency)}`;
    case "expense.deleted":
      return `${who} deleted the expense ${expenseLabel(d, tripCurrency)}`;
    case "member.joined":
      return `${String(d.memberName ?? who)} joined the trip`;
    case "member.left":
      return `${String(d.memberName ?? who)} left the trip`;
    case "member.removed":
      return `${who} removed ${String(d.memberName ?? "a member")} from the trip`;
    case "payment.created":
      return `${who} recorded a payment of ${money(d.amountCents, tripCurrency)} from ${String(d.fromName)} to ${String(d.toName)}`;
    case "trip.locked":
      return `${who} locked the trip`;
    case "trip.unlocked":
      return `${who} unlocked the trip`;
    default:
      return `${who} made a change (${e.type})`;
  }
}

/** Subject and plain-text body of a digest. Contains names only, never an email address. */
export function buildDigest(input: DigestInput): { subject: string; text: string } {
  const { tripName, tripCurrency, events, appUrl, tripId } = input;
  const n = events.length;
  const subject = `${tripName}: ${n} new ${n === 1 ? "update" : "updates"}`;
  const lines = [`Here is what happened in "${tripName}" since your last summary:`, ""];
  for (const e of events) lines.push(`- ${stamp(e.createdAt)}: ${describeEvent(e, tripCurrency)}`);
  lines.push("");
  if (appUrl) {
    lines.push(`Open the trip: ${appUrl.replace(/\/+$/, "")}/trips/${encodeURIComponent(tripId)}/itinerary`, "");
  }
  lines.push("To stop these emails, open the trip, go to Notifications and turn off the daily summary.");
  return { subject, text: `${lines.join("\n")}\n` };
}
