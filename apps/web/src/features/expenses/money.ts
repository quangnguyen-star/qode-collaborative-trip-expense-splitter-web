// Parses a typed amount ("12", "12.5", "1,200.50") into integer cents; null when it is not a valid amount.
export function parseCents(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}
