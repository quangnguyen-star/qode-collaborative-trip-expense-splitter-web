import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

describe.skipIf(!process.env.DATABASE_URL)("multi-currency expenses", () => {
  const app = createApp();

  async function setup() {
    const created = await request(app).post("/api/trips").send({ name: "Tokyo", currency: "USD", ownerName: "Ann" });
    const trip = created.body.trip;
    const cookie = created.headers["set-cookie"] as unknown as string[];
    const join = async (displayName: string) => {
      const res = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName });
      return res.body.member;
    };
    const bob = await join("Bob");
    const cat = await join("Cat");
    return { trip, cookie, ids: [created.body.member.id, bob.id, cat.id] };
  }

  const body = (ids: string[], extra: Record<string, unknown>) => ({
    description: "Dinner",
    amountCents: 10000,
    paidBy: ids[0],
    splitMode: "equal",
    shares: ids.map((memberId) => ({ memberId, shareCents: 0 })),
    ...extra,
  });

  const total = (shares: { shareCents: number }[]) => shares.reduce((a, s) => a + s.shareCents, 0);

  it("converts with an explicit rate, keeps the original and balances to zero", async () => {
    const { trip, cookie, ids } = await setup();
    const res = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send(body(ids, { currency: "EUR", fxRate: "0.333333" }));
    expect(res.status).toBe(201);
    expect(res.body.expense).toMatchObject({
      currency: "EUR",
      originalAmountCents: 10000,
      amountCents: 3333,
      fxRate: "0.333333",
      baseCurrency: "USD",
    });
    expect(total(res.body.expense.shares)).toBe(3333);

    const balances = await request(app).get(`/api/trips/${trip.id}/balances`).set("Cookie", cookie);
    const net = Object.values(balances.body.net as Record<string, number>);
    expect(net.reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("splits exact shares given in the original currency to sum exactly", async () => {
    const { trip, cookie, ids } = await setup();
    const res = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send(
        body(ids, {
          currency: "EUR",
          fxRate: "0.333333",
          splitMode: "exact",
          shares: [
            { memberId: ids[0], shareCents: 5000 },
            { memberId: ids[1], shareCents: 3000 },
            { memberId: ids[2], shareCents: 2000 },
          ],
        }),
      );
    expect(res.status).toBe(201);
    expect(total(res.body.expense.shares)).toBe(res.body.expense.amountCents);
  });

  it("rejects a pair with no table rate when fxRate is omitted", async () => {
    const { trip, cookie, ids } = await setup();
    const res = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send(body(ids, { currency: "ZZZ" }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("fx_rate_required");
  });

  it("keeps the stored rate when only the amount changes", async () => {
    const { trip, cookie, ids } = await setup();
    const created = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", cookie)
      .send(body(ids, { currency: "EUR", fxRate: "2" }));
    const patched = await request(app)
      .patch(`/api/expenses/${created.body.expense.id}`)
      .set("Cookie", cookie)
      .send({ amountCents: 5000 });
    expect(patched.status).toBe(200);
    expect(patched.body.expense).toMatchObject({ fxRate: "2", amountCents: 10000, originalAmountCents: 5000 });
  });

  it("rejects a trip currency change once expenses exist", async () => {
    const { trip, cookie, ids } = await setup();
    const ok = await request(app).patch(`/api/trips/${trip.id}`).set("Cookie", cookie).send({ currency: "GBP" });
    expect(ok.status).toBe(200);
    await request(app).post(`/api/trips/${trip.id}/expenses`).set("Cookie", cookie).send(body(ids, {}));
    const res = await request(app).patch(`/api/trips/${trip.id}`).set("Cookie", cookie).send({ currency: "EUR" });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("has_expenses");
  });
});
