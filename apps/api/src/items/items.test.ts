import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

// These exercise the real database schema, so they only run when DATABASE_URL is set.
describe.skipIf(!process.env.DATABASE_URL)("itinerary items API", () => {
  const app = createApp();

  async function createTrip(ownerName = "Owner") {
    const res = await request(app).post("/api/trips").send({ name: "Lisbon", currency: "eur", ownerName });
    return { trip: res.body.trip, cookie: res.headers["set-cookie"] as unknown as string[] };
  }

  async function addItem(tripId: string, cookie: string[], extra: object = {}) {
    const res = await request(app)
      .post(`/api/trips/${tripId}/items`)
      .set("Cookie", cookie)
      .send({ kind: "activity", title: "Tram 28", ...extra });
    expect(res.status).toBe(201);
    return res.body.item;
  }

  it("creates, lists and updates items with links", async () => {
    const { trip, cookie } = await createTrip();
    const item = await addItem(trip.id, cookie, { links: [{ url: "https://example.com" }] });
    const list = await request(app).get(`/api/trips/${trip.id}/items`).set("Cookie", cookie);
    expect(list.body.items[0]).toMatchObject({ id: item.id, upCount: 0, downCount: 0, myVote: 0 });
    expect(list.body.items[0].links).toHaveLength(1);
    const patch = await request(app)
      .patch(`/api/trips/${trip.id}/items/${item.id}`)
      .set("Cookie", cookie)
      .send({ status: "confirmed" });
    expect(patch.body.item.status).toBe("confirmed");
  });

  it("rejects non-http links with 400", async () => {
    const { trip, cookie } = await createTrip();
    const item = await addItem(trip.id, cookie);
    const bad = await request(app)
      .post(`/api/items/${item.id}/links`)
      .set("Cookie", cookie)
      .send({ url: "javascript:alert(1)" });
    expect(bad.status).toBe(400);
    const ok = await request(app)
      .post(`/api/items/${item.id}/links`)
      .set("Cookie", cookie)
      .send({ url: "http://example.com/a" });
    expect(ok.status).toBe(201);
    const del = await request(app).delete(`/api/items/${item.id}/links/${ok.body.link.id}`).set("Cookie", cookie);
    expect(del.status).toBe(204);
  });

  it("replaces a previous vote, counts correctly and clears with 0", async () => {
    const { trip, cookie } = await createTrip();
    const item = await addItem(trip.id, cookie);
    const vote = (value: number) =>
      request(app).put(`/api/items/${item.id}/vote`).set("Cookie", cookie).send({ value });
    expect((await vote(1)).body.item).toMatchObject({ upCount: 1, downCount: 0, myVote: 1 });
    expect((await vote(-1)).body.item).toMatchObject({ upCount: 0, downCount: 1, myVote: -1 });
    expect((await vote(0)).body.item).toMatchObject({ upCount: 0, downCount: 0, myVote: 0 });
  });

  it("403s another trip's member and restricts delete to creator or owner", async () => {
    const a = await createTrip();
    const b = await createTrip("Other");
    const item = await addItem(a.trip.id, a.cookie);
    const other = await request(app).get(`/api/trips/${a.trip.id}/items`).set("Cookie", b.cookie);
    expect(other.status).toBe(403);
    const otherVote = await request(app).put(`/api/items/${item.id}/vote`).set("Cookie", b.cookie).send({ value: 1 });
    expect(otherVote.status).toBe(403);

    const join = await request(app).post(`/api/invites/${a.trip.inviteToken}/join`).send({ displayName: "Guest" });
    const guest = join.headers["set-cookie"] as unknown as string[];
    const guestDel = await request(app).delete(`/api/trips/${a.trip.id}/items/${item.id}`).set("Cookie", guest);
    expect(guestDel.status).toBe(403);
    const ownerDel = await request(app).delete(`/api/trips/${a.trip.id}/items/${item.id}`).set("Cookie", a.cookie);
    expect(ownerDel.status).toBe(204);
  });
});
