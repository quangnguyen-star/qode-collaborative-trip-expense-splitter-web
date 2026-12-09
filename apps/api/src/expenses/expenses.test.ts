import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

// These exercise the real database schema, so they only run when DATABASE_URL is set.
describe.skipIf(!process.env.DATABASE_URL)("expenses, payments and balances API", () => {
  const app = createApp();

  async function setup() {
    const created = await request(app).post("/api/trips").send({ name: "Lisbon", currency: "eur", ownerName: "Ann" });
    const trip = created.body.trip;
    const owner = created.body.member;
    const cookie = created.headers["set-cookie"] as unknown as string[];
    const join = async (displayName: string) => {
      const res = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName });
      return { member: res.body.member, cookie: res.headers["set-cookie"] as unknown as string[] };
    };
    const bob = await join("Bob");
    const cat = await join("Cat");
    return { trip, owner, cookie, bob, cat };
  }

  it("returns minimal transfers for a 3-person equal split, and a payment reduces them", async () => {
    const { trip, owner, cookie, bob, cat } = await setup();
    const ids = [owner.id, bob.member.id, cat.member.id];
    const res = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send({
        description: "Dinner",
        amountCents: 3000,
        paidBy: owner.id,
        splitMode: "equal",
        shares: ids.map((memberId) => ({ memberId, shareCents: 0 })),
      });
    expect(res.status).toBe(201);

    const list = await request(app).get(`/api/trips/${trip.id}/expenses`).set("Cookie", cookie);
    expect(list.body.expenses).toHaveLength(1);

    const balances = await request(app).get(`/api/trips/${trip.id}/balances`).set("Cookie", cookie);
    expect(balances.body.net[owner.id]).toBe(2000);
    expect(balances.body.transfers).toHaveLength(2);
    for (const t of balances.body.transfers) {
      expect(t.to).toBe(owner.id);
      expect(t.amountCents).toBe(1000);
    }

    const pay = await request(app)
      .post(`/api/trips/${trip.id}/payments`)
      .set("Cookie", bob.cookie)
      .send({ fromMember: bob.member.id, toMember: owner.id, amountCents: 1000 });
    expect(pay.status).toBe(201);
    const after = await request(app).get(`/api/trips/${trip.id}/balances`).set("Cookie", cookie);
    expect(after.body.net[bob.member.id]).toBe(0);
    expect(after.body.transfers).toEqual([{ from: cat.member.id, to: owner.id, amountCents: 1000 }]);
  });

  it("rejects shares that do not sum to the amount or name outsiders with 400", async () => {
    const { trip, owner, cookie } = await setup();
    const other = await setup();
    const base = { description: "Taxi", amountCents: 1000, paidBy: owner.id, splitMode: "exact" };
    const badSum = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send({ ...base, shares: [{ memberId: owner.id, shareCents: 900 }] });
    expect(badSum.status).toBe(400);
    const outsider = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send({ ...base, shares: [{ memberId: other.owner.id, shareCents: 1000 }] });
    expect(outsider.status).toBe(400);
  });

  it("403s a non-member and lets only the creator or owner delete an expense", async () => {
    const { trip, cookie, bob, cat } = await setup();
    const outsider = await setup();
    expect((await request(app).get(`/api/trips/${trip.id}/balances`).set("Cookie", outsider.cookie)).status).toBe(403);

    const created = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", bob.cookie)
      .send({
        description: "Snacks",
        amountCents: 500,
        paidBy: bob.member.id,
        splitMode: "exact",
        shares: [{ memberId: bob.member.id, shareCents: 500 }],
      });
    const eid = created.body.expense.id;
    expect((await request(app).delete(`/api/expenses/${eid}`).set("Cookie", cat.cookie)).status).toBe(403);
    expect((await request(app).delete(`/api/expenses/${eid}`).set("Cookie", cookie)).status).toBe(204);
  });
});
