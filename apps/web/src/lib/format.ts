import { site } from "@/config/site";

// Formatting for anything a person reads. Never show a raw ISO date ("2024-03-12"),
// a bare decimal ("0.00") or a number without grouping: use these. Locale and currency
// come from config/site.ts; pass `currency` for a one-off (e.g. "VND").

const toDate = (value: string | number | Date) => (value instanceof Date ? value : new Date(value));

/** "Mar 12, 2024" */
export function formatDate(value: string | number | Date): string {
  return new Intl.DateTimeFormat(site.locale, { dateStyle: "medium" }).format(toDate(value));
}

/** "Mar 12, 2024, 10:32 AM" */
export function formatDateTime(value: string | number | Date): string {
  return new Intl.DateTimeFormat(site.locale, { dateStyle: "medium", timeStyle: "short" }).format(toDate(value));
}

/** "3 days ago", "in 2 hours" */
export function formatRelative(value: string | number | Date, now: Date = new Date()): string {
  const seconds = Math.round((toDate(value).getTime() - now.getTime()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60],
  ];
  const rtf = new Intl.RelativeTimeFormat(site.locale, { numeric: "auto" });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return rtf.format(seconds, "second");
}

/** "$1,440" — whole units unless the amount has cents, or `decimals` is given. */
export function formatMoney(amount: number, opts: { currency?: string; decimals?: number } = {}): string {
  const decimals = opts.decimals ?? (Number.isInteger(amount) ? 0 : 2);
  return new Intl.NumberFormat(site.locale, {
    style: "currency",
    currency: opts.currency ?? site.currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

/** "12,480" */
export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat(site.locale, { maximumFractionDigits: decimals }).format(value);
}
