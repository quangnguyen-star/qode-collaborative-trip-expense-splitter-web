import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

describe.skipIf(!process.env.DATABASE_URL)("activity feed API", () => {
  const app = createApp();

  async function setup() {
    const res = await request(app).post("/api/trips").send({ name: "Lisbon", currency: "eur", ownerName: "Ana" });
    const cookie = res.headers["set-cookie"] as unknown as string[];
    return { tripId: res.body.trip.id as string, memberId: res.body.member.id as string, cookie };
  }

  it("records mutations newest first and paginates", async () => {
    const { tripId, memberId, cookie } = await setup();
    for (const description of ["One", "Two", "Three"]) {
      const r = await request(app)
        .post(`/api/trips/${tripId}/expenses`)
        .set("Cookie", cookie)
        .send({ description, amountCents: 1000, paidBy: memberId, splitMode: "equal", shares: [{ memberId, shareCents: 0 }] });
      expect(r.status).toBe(201);
    }
    await request(app).patch(`/api/trips/${tripId}/lock`).set("Cookie", cookie).send({ locked: true }).expect(200);

    const first = await request(app).get(`/api/trips/${tripId}/activity?limit=2`).set("Cookie", cookie);
    expect(first.status).toBe(200);
    expect(first.body.events.map((e: { type: string }) => e.type)).toEqual(["trip.locked", "expense.created"]);
    expect(first.body.events[0].actorName).toBe("Ana");
    expect(first.body.nextCursor).toEqual(expect.any(String));

    const second = await request(app)
      .get(`/api/trips/${tripId}/activity?limit=2&cursor=${first.body.nextCursor}`)
      .set("Cookie", cookie);
    expect(second.body.events).toHaveLength(2);
    expect(second.body.nextCursor).toBeNull();
    expect(second.body.events[0].data.description).toBe("Two");
  });

  it("rejects anonymous callers and bad cursors", async () => {
    const { tripId, cookie } = await setup();
    await request(app).get(`/api/trips/${tripId}/activity`).expect(401);
    await request(app).get(`/api/trips/${tripId}/activity?cursor=bogus`).set("Cookie", cookie).expect(400);
  });
});
