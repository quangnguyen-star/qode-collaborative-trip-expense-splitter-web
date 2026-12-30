import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

// None of these reach the database: invalid bodies are rejected before any query runs.
describe("POST /api/trips is open to first-time visitors but bounded", () => {
  const app = createApp();

  it("does not demand credentials and rejects oversized input with 400", async () => {
    const res = await request(app)
      .post("/api/trips")
      .send({ name: "x".repeat(121), currency: "EUR", ownerName: "Owner" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("invalid_request");
  });

  it("rate-limits repeated creation from one client with 429", async () => {
    let last = 0;
    for (let i = 0; i < 40; i++) {
      last = (await request(app).post("/api/trips").send({})).status;
    }
    expect(last).toBe(429);
  });
});
