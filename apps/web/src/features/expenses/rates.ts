import { formatRate } from "@scaffold/shared";

// Approximate reference rates (1 USD = X units). They only prefill the rate field; the user can
// always edit it, and a pair that is not listed here needs a manual rate.
const PER_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 155,
  CAD: 1.37,
  AUD: 1.52,
  CHF: 0.88,
  VND: 25400,
  THB: 36,
};

export const CURRENCY_CODES = Object.keys(PER_USD);

// "1 unit of `from` = X units of `to`", or null when either currency is not in the table.
export function suggestedRate(from: string, to: string): string | null {
  if (from === to) return "1";
  const a = PER_USD[from];
  const b = PER_USD[to];
  if (!a || !b) return null;
  const micros = Math.round((b / a) * 1e6);
  return micros > 0 ? formatRate(micros) : null;
}
