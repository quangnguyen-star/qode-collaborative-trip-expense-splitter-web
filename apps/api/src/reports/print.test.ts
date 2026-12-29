import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("@scaffold/db", () => ({
  getPool: () => ({ connect: async () => ({ query: async () => ({ rows: [] }), release: () => undefined }) }),
}));

vi.mock("../auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../auth")>()),
  memberFromCookies: async () => ({ id: "m1" }),
  sessionTripIds: () => ["trip1"],
}));

import { reportsRouter } from "./index";

const app = express().use("/api", reportsRouter);

describe("GET /api/reports/print", () => {
  it("escapes the title instead of reflecting markup", async () => {
    const title = "</h1><script>alert(1);</script><h1>";
    const res = await request(app).get("/api/reports/print").query({ title });
    expect(res.status).toBe(200);
    expect(res.text).not.toContain("<script>");
    expect(res.text).toContain("&lt;script&gt;alert(1);&lt;/script&gt;");
  });

  it("keeps a plain title and the default", async () => {
    expect((await request(app).get("/api/reports/print").query({ title: "Lisbon" })).text).toContain("<h1>Lisbon</h1>");
    expect((await request(app).get("/api/reports/print")).text).toContain("<h1>Trip report</h1>");
  });
});
