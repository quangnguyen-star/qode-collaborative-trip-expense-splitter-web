import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

describe.skipIf(!process.env.DATABASE_URL)("roles, trip lock, expense edit and soft member removal", () => {
  const app = createApp();

  async function setup() {
    const created = await request(app).post("/api/trips").send({ name: "Rome", currency: "eur", ownerName: "Ann" });
    const trip = created.body.trip;
    const owner = { member: created.body.member, cookie: created.headers["set-cookie"] as unknown as string[] };
    const join = async (displayName: string) => {
      const res = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName });
      return { member: res.body.member, cookie: res.headers["set-cookie"] as unknown as string[] };
    };
    return { trip, owner, bob: await join("Bob"), cat: await join("Cat") };
  }

  const equal = (ids: string[]) => ids.map((memberId) => ({ memberId, shareCents: 0 }));

  async function addExpense(tripId: string, who: { cookie: string[] }, paidBy: string, ids: string[]) {
    return request(app)
      .post(`/api/trips/${tripId}/expenses`)
      .set("Cookie", who.cookie)
      .send({ description: "Dinner", amountCents: 9000, paidBy, splitMode: "equal", shares: equal(ids) });
  }

  async function balances(tripId: string, who: { cookie: string[] }) {
    const res = await request(app).get(`/api/trips/${tripId}/balances`).set("Cookie", who.cookie);
    const net = res.body.net as Record<string, number>;
    expect(Object.values(net).reduce((a, b) => a + b, 0)).toBe(0);
    expect(res.body.transfers.length).toBeLessThanOrEqual(Object.keys(net).length - 1);
    return net;
  }

  it("enforces the creator/organizer matrix and keeps balances consistent through edits", async () => {
    const { trip, owner, bob, cat } = await setup();
    const ids = [owner.member.id, bob.member.id, cat.member.id];
    const mine = (await addExpense(trip.id, bob, bob.member.id, ids)).body.expense;
    const other = (await addExpense(trip.id, owner, owner.member.id, ids)).body.expense;

    const denied = await request(app)
      .patch(`/api/expenses/${other.id}`)
      .set("Cookie", bob.cookie)
      .send({ description: "x" });
    expect(denied.status).toBe(403);
    expect((await request(app).delete(`/api/expenses/${other.id}`).set("Cookie", bob.cookie)).status).toBe(403);

    const edit = await request(app)
      .patch(`/api/expenses/${mine.id}`)
      .set("Cookie", bob.cookie)
      .send({ amountCents: 6000, paidBy: cat.member.id });
    expect(edit.status).toBe(200);
    const net = await balances(trip.id, owner);
    expect(net[owner.member.id]).toBe(4000);
    expect(net[bob.member.id]).toBe(-5000);
    expect(net[cat.member.id]).toBe(1000);

    expect((await request(app).delete(`/api/expenses/${mine.id}`).set("Cookie", owner.cookie)).status).toBe(204);
    const after = await balances(trip.id, owner);
    expect(after[owner.member.id]).toBe(6000);
  });

  it("locks the trip for members but not the organizer, and unlock restores creation", async () => {
    const { trip, owner, bob } = await setup();
    const ids = [owner.member.id, bob.member.id];
    const exp = (await addExpense(trip.id, bob, bob.member.id, ids)).body.expense;
    const lockCall = (who: { cookie: string[] }, locked: boolean) =>
      request(app).patch(`/api/trips/${trip.id}/lock`).set("Cookie", who.cookie).send({ locked });

    expect((await lockCall(bob, true)).status).toBe(403);
    expect((await lockCall(owner, true)).body.trip.locked).toBe(true);

    const post = await addExpense(trip.id, bob, bob.member.id, ids);
    expect(post.status).toBe(409);
    expect(post.body.error).toBe("trip_locked");
    const patch = (who: { cookie: string[] }) =>
      request(app).patch(`/api/expenses/${exp.id}`).set("Cookie", who.cookie).send({ description: "y" });
    expect((await patch(bob)).status).toBe(409);
    expect((await request(app).delete(`/api/expenses/${exp.id}`).set("Cookie", bob.cookie)).status).toBe(409);
    expect((await patch(owner)).status).toBe(200);

    await lockCall(owner, false);
    expect((await addExpense(trip.id, bob, bob.member.id, ids)).status).toBe(201);
  });

  it("soft-removes a member: session ends, history and balances stay, no new splits", async () => {
    const { trip, owner, bob, cat } = await setup();
    const ids = [owner.member.id, bob.member.id, cat.member.id];
    await addExpense(trip.id, owner, owner.member.id, ids);
    await request(app)
      .post(`/api/trips/${trip.id}/payments`)
      .set("Cookie", owner.cookie)
      .send({ fromMember: bob.member.id, toMember: owner.member.id, amountCents: 1000 });
    const before = await balances(trip.id, owner);

    const remove = (who: { cookie: string[] }, id: string) =>
      request(app).delete(`/api/trips/${trip.id}/members/${id}`).set("Cookie", who.cookie);
    expect((await remove(owner, owner.member.id)).status).toBe(409);
    expect((await remove(bob, cat.member.id)).status).toBe(403);
    expect((await remove(owner, bob.member.id)).status).toBe(204);

    expect([401, 403]).toContain((await request(app).get(`/api/trips/${trip.id}`).set("Cookie", bob.cookie)).status);
    expect(await balances(trip.id, owner)).toEqual(before);
    const detail = await request(app).get(`/api/trips/${trip.id}`).set("Cookie", owner.cookie);
    expect(detail.body.members.find((m: { id: string }) => m.id === bob.member.id).removed).toBe(true);
    expect((await addExpense(trip.id, owner, owner.member.id, ids)).status).toBe(400);
    expect((await addExpense(trip.id, owner, bob.member.id, [owner.member.id])).status).toBe(400);
  });
});
