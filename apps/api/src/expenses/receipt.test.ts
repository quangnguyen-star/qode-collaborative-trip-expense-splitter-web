import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { FakeObjectStore, setObjectStore } from "../storage";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const PDF = Buffer.from("%PDF-1.4\n%%EOF\n");

describe.skipIf(!process.env.DATABASE_URL)("expense receipts", () => {
  const app = createApp();
  const store = new FakeObjectStore();
  beforeAll(() => setObjectStore(store));
  afterAll(() => setObjectStore(null));

  async function setup() {
    const created = await request(app).post("/api/trips").send({ name: "Rome", currency: "eur", ownerName: "Ann" });
    const trip = created.body.trip;
    const owner = { member: created.body.member, cookie: created.headers["set-cookie"] as unknown as string[] };
    const join = async (displayName: string) => {
      const res = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName });
      return { member: res.body.member, cookie: res.headers["set-cookie"] as unknown as string[] };
    };
    const bob = await join("Bob");
    const cat = await join("Cat");
    const exp = await request(app)
      .post(`/api/trips/${trip.id}/expenses`)
      .set("Cookie", bob.cookie)
      .send({
        description: "Dinner",
        amountCents: 3000,
        paidBy: bob.member.id,
        splitMode: "equal",
        shares: [owner.member.id, bob.member.id].map((memberId) => ({ memberId, shareCents: 0 })),
      });
    return { trip, owner, bob, cat, expense: exp.body.expense };
  }

  const upload = (id: string, cookie: string[], buf: Buffer, type: string, name = "r.bin") =>
    request(app)
      .post(`/api/expenses/${id}/receipt`)
      .set("Cookie", cookie)
      .attach("file", buf, { filename: name, contentType: type });

  it("uploads, replaces, views and deletes with the permission matrix", async () => {
    const { owner, bob, cat, expense } = await setup();
    const url = `/api/expenses/${expense.id}/receipt`;

    expect((await request(app).post(url)).status).toBe(401);
    expect((await upload(expense.id, cat.cookie, PNG, "image/png")).status).toBe(403);
    expect((await request(app).post(url).set("Cookie", bob.cookie)).status).toBe(400);

    const first = await upload(expense.id, bob.cookie, PNG, "image/png", "a.png");
    expect(first.status).toBe(201);
    const before = new Set(store.objects.keys());
    expect(before.size).toBeGreaterThan(0);

    const replaced = await upload(expense.id, owner.cookie, PDF, "application/pdf", "a.pdf");
    expect(replaced.status).toBe(200);
    const mine = [...before].filter((k) => k.includes(expense.id));
    for (const key of mine) expect(store.objects.has(key)).toBe(false);

    const view = await request(app).get(url).set("Cookie", cat.cookie);
    expect(view.status).toBe(200);
    expect(view.headers["content-type"]).toContain("application/pdf");
    expect(view.headers["x-content-type-options"]).toBe("nosniff");
    expect(view.headers["content-disposition"]).toContain("inline");
    expect((await request(app).get(url)).status).toBe(401);

    expect((await request(app).delete(url).set("Cookie", cat.cookie)).status).toBe(403);
    expect((await request(app).delete(url).set("Cookie", owner.cookie)).status).toBe(204);
    expect((await request(app).get(url).set("Cookie", bob.cookie)).status).toBe(404);
  });

  it("rejects oversize, wrong type and mislabelled files", async () => {
    const { bob, expense } = await setup();
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 - PNG.length + 1)]);
    expect((await upload(expense.id, bob.cookie, big, "image/png")).status).toBe(413);
    expect((await upload(expense.id, bob.cookie, Buffer.from("hello"), "text/plain")).status).toBe(415);
    expect((await upload(expense.id, bob.cookie, Buffer.from("hello"), "image/png")).status).toBe(415);
    expect((await upload(expense.id, bob.cookie, PNG, "application/pdf")).status).toBe(415);
  });

  it("blocks creators on a locked trip and removes the object with the expense", async () => {
    const { trip, owner, bob, expense } = await setup();
    expect((await upload(expense.id, bob.cookie, PNG, "image/png")).status).toBe(201);
    const key = [...store.objects.keys()].find((k) => k.includes(expense.id));
    expect(key).toBeDefined();

    const lock = await request(app).patch(`/api/trips/${trip.id}/lock`).set("Cookie", owner.cookie).send({ locked: true });
    expect(lock.status).toBeLessThan(300);
    expect((await upload(expense.id, bob.cookie, PNG, "image/png")).status).toBe(409);

    expect((await request(app).delete(`/api/expenses/${expense.id}`).set("Cookie", owner.cookie)).status).toBe(204);
    expect(store.objects.has(key as string)).toBe(false);
  });
});
