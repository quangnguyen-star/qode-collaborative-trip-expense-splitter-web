import { describe, expect, it } from "vitest";
import { simplifyDebts, splitEqual, splitExact, type Transfer } from "./settle";

function applyTransfers(net: Record<string, number>, transfers: Transfer[]) {
  const left = { ...net };
  for (const t of transfers) {
    left[t.from] += t.amount;
    left[t.to] -= t.amount;
  }
  return left;
}

describe("simplifyDebts", () => {
  it("returns nothing for empty input", () => {
    expect(simplifyDebts({})).toEqual([]);
  });

  it("returns nothing when already settled", () => {
    expect(simplifyDebts({ a: 0, b: 0 })).toEqual([]);
  });

  it("settles two people with one transfer", () => {
    expect(simplifyDebts({ a: 500, b: -500 })).toEqual([
      { from: "b", to: "a", amount: 500 },
    ]);
  });

  it("collapses a chain A->B->C into A->C", () => {
    // A owes B 10 and B owes C 10, so B nets to zero.
    expect(simplifyDebts({ a: -10, b: 0, c: 10 })).toEqual([
      { from: "a", to: "c", amount: 10 },
    ]);
  });

  it("handles a group of five", () => {
    const net = { a: 70, b: -30, c: -20, d: 10, e: -30 };
    const transfers = simplifyDebts(net);
    expect(transfers.length).toBeLessThanOrEqual(4);
    expect(
      Object.values(applyTransfers(net, transfers)).every((v) => v === 0),
    ).toBe(true);
  });

  it("settles every balance exactly with at most n-1 transfers (property)", () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let run = 0; run < 200; run++) {
      const n = 1 + Math.floor(rand() * 8);
      const net: Record<string, number> = {};
      let sum = 0;
      for (let i = 0; i < n - 1; i++) {
        const v = Math.floor(rand() * 20001) - 10000;
        net[`m${i}`] = v;
        sum += v;
      }
      net[`m${n - 1}`] = -sum;
      const transfers = simplifyDebts(net);
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, n - 1));
      expect(transfers.every((t) => t.amount > 0)).toBe(true);
      expect(
        Object.values(applyTransfers(net, transfers)).every((v) => v === 0),
      ).toBe(true);
    }
  });
});

describe("splitEqual", () => {
  it("splits evenly", () => {
    expect(splitEqual(900, ["a", "b", "c"])).toEqual({ a: 300, b: 300, c: 300 });
  });

  it("gives remainder cents to the lowest sorted ids", () => {
    expect(splitEqual(100, ["c", "a", "b"])).toEqual({ a: 34, b: 33, c: 33 });
    expect(splitEqual(101, ["c", "a", "b"])).toEqual({ a: 34, b: 34, c: 33 });
  });

  it("always sums to the amount", () => {
    const shares = splitEqual(1001, ["a", "b", "c", "d", "e", "f", "g"]);
    expect(Object.values(shares).reduce((s, v) => s + v, 0)).toBe(1001);
  });

  it("rejects bad input", () => {
    expect(() => splitEqual(100, [])).toThrow();
    expect(() => splitEqual(10.5, ["a"])).toThrow();
  });
});

describe("splitExact", () => {
  it("accepts shares that sum to the amount", () => {
    expect(splitExact(100, { a: 60, b: 40 })).toEqual({ a: 60, b: 40 });
  });

  it("rejects shares that do not sum to the amount", () => {
    expect(() => splitExact(100, { a: 60, b: 30 })).toThrow(/sum/);
  });

  it("rejects negative or fractional shares", () => {
    expect(() => splitExact(100, { a: 110, b: -10 })).toThrow();
    expect(() => splitExact(100, { a: 50.5, b: 49.5 })).toThrow();
  });
});
