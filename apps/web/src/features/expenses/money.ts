import { currencyExponent } from "@scaffold/shared";

// Parses a typed amount ("12", "12.5", "1,200.50") into integer minor units of `currency`
// (cents for USD, whole units for JPY); null when it is not a valid amount.
export function parseMinor(input: string, currency = "USD"): number | null {
  const exp = currencyExponent(currency);
  const cleaned = input.trim().replace(/,/g, "");
  const re = exp === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${exp}})?$`);
  if (!re.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 10 ** exp);
}

export function parseCents(input: string): number | null {
  return parseMinor(input, "USD");
}

export function minorToInput(minor: number, currency = "USD"): string {
  return (minor / 10 ** currencyExponent(currency)).toFixed(currencyExponent(currency));
}

// Minor units to the major-unit number formatMoney expects.
export function minorToMajor(minor: number, currency: string): number {
  return minor / 10 ** currencyExponent(currency);
}
