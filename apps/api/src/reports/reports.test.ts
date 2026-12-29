import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const memberFromCookies = vi.fn();

vi.mock("@scaffold/db", () => ({
  getPool: () => ({ query: async () => ({ rows: [] }) }),
}));
vi.mock("../auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../auth")>()),
  memberFromCookies: (...args: unknown[]) => memberFromCookies(...args),
  sessionTripIds: (req: express.Request) => Object.keys(req.cookies ?? {}),
}));

import { reportsRouter } from "./index";

const app = express();
app.use(cookieParser());
app.use("/api", reportsRouter);

describe("protected report routes", () => {
  beforeEach(() => memberFromCookies.mockReset());

  for (const path of ["/api/reports/members", "/api/reports/print", "/api/reports/expenses"]) {
    it(`${path} answers 401 without a session cookie`, async () => {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    });

    it(`${path} answers 401 when the cookie is not valid`, async () => {
      memberFromCookies.mockResolvedValue(null);
      const res = await request(app).get(path).set("Cookie", "trip1=bad");
      expect(res.status).toBe(401);
    });
  }

  for (const path of ["/api/reports/members", "/api/reports/print"]) {
    it(`${path} still works with a valid session`, async () => {
      memberFromCookies.mockResolvedValue({ id: "m1" });
      const res = await request(app).get(path).set("Cookie", "trip1=ok");
      expect(res.status).toBe(200);
    });
  }

  it("public share routes stay open", async () => {
    const res = await request(app).get("/api/reports/share");
    expect(res.status).toBe(200);
  });
});
