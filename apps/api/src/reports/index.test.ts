import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();

vi.mock("@scaffold/db", () => ({
  getPool: () => ({ connect: async () => ({ query, release: () => undefined }) }),
}));

vi.mock("../auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../auth")>()),
  memberFromCookies: async () => ({ id: "m1" }),
  sessionTripIds: () => ["trip1"],
}));

import { reportsRouter } from "./index";

const app = express().use("/api", reportsRouter);

describe("GET /api/reports/expenses", () => {
  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [] });
  });

  it("passes an injection-style search as a bound parameter, not SQL text", async () => {
    const payload = "' OR '1'='1";
    const res = await request(app).get("/api/reports/expenses").query({ search: payload });
    expect(res.status).toBe(200);

    const select = query.mock.calls.find(([sql]) => String(sql).includes("FROM expenses"));
    expect(select).toBeDefined();
    const [sql, params] = select as [string, unknown[]];
    expect(sql).not.toContain("OR '1'='1");
    expect(params).toEqual([payload, 50]);
  });
});
