/**
 * FX core. Money is integer minor units, rates are integer micro-units (1e-6), and all
 * arithmetic is BigInt: no floats anywhere.
 */

const ZERO_EXPONENT = new Set(["JPY", "KRW", "VND", "CLP", "ISK", "UGX", "XAF", "XOF", "XPF", "PYG", "RWF"]);
const THREE_EXPONENT = new Set(["BHD", "JOD", "KWD", "OMR", "TND"]);

const MICROS = 1_000_000n;
const RATE_RE = /^\d{1,9}(\.\d{1,6})?$/;

export function currencyExponent(code: string): number {
  if (!/^[A-Z]{3}$/.test(code)) throw new Error(`invalid currency code: ${code}`);
  if (ZERO_EXPONENT.has(code)) return 0;
  if (THREE_EXPONENT.has(code)) return 3;
  return 2;
}

/** Parses a decimal rate string into micro-units. Rejects > 6 decimals and rates <= 0. */
export function parseRate(input: string): bigint {
  if (!RATE_RE.test(input)) throw new Error(`invalid rate: ${input}`);
  const [whole, frac = ""] = input.split(".");
  const micros = BigInt(whole) * MICROS + BigInt(frac.padEnd(6, "0"));
  if (micros <= 0n) throw new Error("rate must be greater than 0");
  return micros;
}

/** Inverse of parseRate; trailing zeros are trimmed ("1.500000" -> "1.5"). */
export function formatRate(rateMicros: bigint | number): string {
  const m = BigInt(rateMicros);
  if (m <= 0n) throw new Error("rate must be greater than 0");
  const whole = m / MICROS;
  const frac = (m % MICROS).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/** Integer division rounding half away from zero. */
function divRoundHalfUp(num: bigint, den: bigint): bigint {
  const neg = num < 0n;
  const abs = neg ? -num : num;
  const q = (2n * abs + den) / (2n * den);
  return neg ? -q : q;
}

/**
 * base = round_half_up(original_minor * rateMicros * 10^(baseExp - origExp) / 1e6),
 * so currencies with different exponents (JPY 0, USD 2) convert exactly.
 */
export function convertMinor(
  originalMinor: number,
  rateMicros: bigint | number,
  originalCurrency: string,
  baseCurrency: string,
): number {
  if (!Number.isInteger(originalMinor)) throw new Error("amount must be an integer");
  const rate = BigInt(rateMicros);
  if (rate <= 0n) throw new Error("rate must be greater than 0");
  const shift = currencyExponent(baseCurrency) - currencyExponent(originalCurrency);
  let num = BigInt(originalMinor) * rate;
  let den = MICROS;
  if (shift >= 0) num *= 10n ** BigInt(shift);
  else den *= 10n ** BigInt(-shift);
  return Number(divRoundHalfUp(num, den));
}

/**
 * Splits `total` across `weights` by largest remainder so the parts sum exactly to `total`.
 * Ties go to the earlier index, which keeps the result deterministic.
 */
export function allocateProportional(total: number, weights: number[]): number[] {
  if (!Number.isInteger(total) || total < 0) throw new Error("total must be a non-negative integer");
  if (weights.length === 0) throw new Error("weights must not be empty");
  if (weights.some((w) => !Number.isInteger(w) || w < 0)) {
    throw new Error("weights must be non-negative integers");
  }
  const sum = weights.reduce((a, w) => a + BigInt(w), 0n);
  if (sum === 0n) throw new Error("weights must not sum to zero");
  const t = BigInt(total);
  const parts = weights.map((w) => (t * BigInt(w)) / sum);
  const rems = weights.map((w, i) => ({ i, r: (t * BigInt(w)) % sum }));
  let left = Number(t - parts.reduce((a, p) => a + p, 0n));
  rems.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  const out = parts.map(Number);
  for (const { i } of rems) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}
