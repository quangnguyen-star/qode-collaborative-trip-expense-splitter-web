import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = vi.fn();

vi.mock("@scaffold/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("@scaffold/db")>();
  const chain = () => ({ from: () => ({ where: () => rows() }) });
  return { ...original, db: { select: chain } };
});

import { tripsRouter } from "./index";

const app = express().use("/api", tripsRouter);
const validToken = "A".repeat(32);

describe("GET /api/invites/:token", () => {
  beforeEach(() => rows.mockReset());

  it("answers without a session and exposes only the trip name and member count", async () => {
    rows
      .mockResolvedValueOnce([{ id: "t1", name: "Lisbon", inviteToken: validToken, createdBy: "m1" }])
      .mockResolvedValueOnce([{ n: 2 }]);
    const res = await request(app).get(`/api/invites/${validToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tripName: "Lisbon", memberCount: 2 });
  });

  it("returns the same 404 for an unknown token and a malformed one", async () => {
    rows.mockResolvedValueOnce([]);
    const unknown = await request(app).get(`/api/invites/${validToken}`);
    const malformed = await request(app).get("/api/invites/1");
    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(404);
    expect(malformed.body).toEqual(unknown.body);
    expect(rows).toHaveBeenCalledTimes(1);
  });
});
