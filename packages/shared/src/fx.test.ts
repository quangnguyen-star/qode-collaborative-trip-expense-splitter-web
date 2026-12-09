import { describe, expect, it } from "vitest";
import { allocateProportional, convertMinor, currencyExponent, formatRate, parseRate } from "./fx";

describe("parseRate / formatRate", () => {
  it("parses to micro-units and round-trips", () => {
    expect(parseRate("1")).toBe(1_000_000n);
    expect(parseRate("0.000001")).toBe(1n);
    expect(parseRate("25400.5")).toBe(25_400_500_000n);
    expect(formatRate(parseRate("1.250000"))).toBe("1.25");
    expect(formatRate(2_000_000n)).toBe("2");
  });
  it("rejects more than 6 decimals, zero and malformed", () => {
    expect(() => parseRate("1.0000001")).toThrow();
    expect(() => parseRate("0")).toThrow();
    expect(() => parseRate("0.000000")).toThrow();
    expect(() => parseRate("-1")).toThrow();
    expect(() => parseRate("")).toThrow();
  });
});

describe("currencyExponent", () => {
  it("respects exponents and rejects lowercase", () => {
    expect(currencyExponent("USD")).toBe(2);
    expect(currencyExponent("JPY")).toBe(0);
    expect(currencyExponent("KWD")).toBe(3);
    expect(() => currencyExponent("usd")).toThrow();
  });
});

describe("convertMinor", () => {
  it("converts across exponents exactly", () => {
    // 1000 JPY at 0.0065 USD/JPY = 6.50 USD = 650 cents
    expect(convertMinor(1000, parseRate("0.0065"), "JPY", "USD")).toBe(650);
    // 10.00 USD at 155 JPY/USD = 1550 JPY
    expect(convertMinor(1000, parseRate("155"), "USD", "JPY")).toBe(1550);
    expect(convertMinor(1234, parseRate("1"), "USD", "USD")).toBe(1234);
  });
  it("rounds half up deterministically", () => {
    expect(convertMinor(1, parseRate("0.5"), "USD", "USD")).toBe(1);
    expect(convertMinor(3, parseRate("0.5"), "USD", "USD")).toBe(2);
    expect(convertMinor(1, parseRate("0.499999"), "USD", "USD")).toBe(0);
  });
  it("rejects bad input", () => {
    expect(() => convertMinor(1, 0n, "USD", "USD")).toThrow();
    expect(() => convertMinor(1, 1_000_000n, "usd", "USD")).toThrow();
  });
});

describe("allocateProportional", () => {
  it("sums exactly to the total", () => {
    const out = allocateProportional(100, [1, 1, 1]);
    expect(out).toEqual([34, 33, 33]);
    expect(out.reduce((a, b) => a + b, 0)).toBe(100);
    const odd = allocateProportional(1001, [333, 333, 334, 7]);
    expect(odd.reduce((a, b) => a + b, 0)).toBe(1001);
  });
  it("handles zero weights and rejects all-zero", () => {
    expect(allocateProportional(10, [0, 5, 5])).toEqual([0, 5, 5]);
    expect(() => allocateProportional(10, [0, 0])).toThrow();
  });
});
