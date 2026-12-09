export interface FxSeedRate {
  from: string;
  to: string;
  rateMicros: number;
}

// Approximate reference rates: 1 unit of `from` = rateMicros / 1e6 units of `to`.
// They only pre-fill the rate field; the user can always override it, and a pair that
// is not listed here needs a manual rate.
const PER_USD: Record<string, number> = {
  EUR: 0.92,
  GBP: 0.79,
  JPY: 155,
  CAD: 1.37,
  AUD: 1.52,
  CHF: 0.88,
  VND: 25400,
  THB: 36,
};

const toMicros = (n: number) => Math.round(n * 1e6);

export const FX_SEED_RATES: FxSeedRate[] = Object.entries(PER_USD).flatMap(([code, perUsd]) => [
  { from: "USD", to: code, rateMicros: toMicros(perUsd) },
  { from: code, to: "USD", rateMicros: toMicros(1 / perUsd) },
]);
