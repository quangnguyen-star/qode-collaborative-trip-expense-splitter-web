import { getPool } from "@scaffold/db";
import * as schema from "@scaffold/db/schema";
import { drizzle } from "drizzle-orm/node-postgres";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app";

// These exercise the real database schema, so they only run when DATABASE_URL is set.
describe.skipIf(!process.env.DATABASE_URL)("trips, auth and invites API", () => {
  const app = createApp();

  // The schema is applied with db:push and no migrations are committed, so a fresh test
  // database has no tables until we push them here.
  beforeAll(async () => {
    const { pushSchema } = await import("drizzle-kit/api");
    const { apply } = await pushSchema(schema, drizzle(getPool()) as never);
    await apply();
  }, 60_000);

  async function createTrip(ownerName = "Owner") {
    const res = await request(app).post("/api/trips").send({ name: "Lisbon", currency: "eur", ownerName });
    expect(res.status).toBe(201);
    return { trip: res.body.trip, cookie: res.headers["set-cookie"] as unknown as string[] };
  }

  it("sets an httpOnly session cookie on create and lets the owner read the trip", async () => {
    const { trip, cookie } = await createTrip();
    expect(cookie[0]).toMatch(/HttpOnly/i);
    const res = await request(app).get(`/api/trips/${trip.id}`).set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.trip.currency).toBe("EUR");
  });

  it("returns 401 without a session and 403 for a non-member", async () => {
    const a = await createTrip();
    const b = await createTrip("Other");
    expect((await request(app).get(`/api/trips/${a.trip.id}`)).status).toBe(401);
    expect((await request(app).get(`/api/trips/${a.trip.id}`).set("Cookie", b.cookie)).status).toBe(403);
  });

  it("joins with a valid token, and a rotated token returns 404", async () => {
    const { trip, cookie } = await createTrip();
    const info = await request(app).get(`/api/invites/${trip.inviteToken}`);
    expect(info.body).toEqual({ tripName: "Lisbon", memberCount: 1 });

    const join = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName: "Guest" });
    expect(join.status).toBe(201);
    const guestCookie = join.headers["set-cookie"] as unknown as string[];
    expect(guestCookie).toBeDefined();

    expect((await request(app).post(`/api/trips/${trip.id}/invite/rotate`).set("Cookie", guestCookie)).status).toBe(403);
    const rotated = await request(app).post(`/api/trips/${trip.id}/invite/rotate`).set("Cookie", cookie);
    expect(rotated.status).toBe(200);
    expect((await request(app).get(`/api/invites/${trip.inviteToken}`)).status).toBe(404);
    expect((await request(app).get(`/api/invites/${rotated.body.trip.inviteToken}`)).status).toBe(200);
  });

  it("lets a member remove themselves, and 404s a member id from another trip", async () => {
    const { trip, cookie } = await createTrip();
    const other = await createTrip("Other");
    const join = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName: "Guest" });
    const guestCookie = join.headers["set-cookie"] as unknown as string[];

    const cross = await request(app).delete(`/api/trips/${trip.id}/members/${other.trip.createdBy}`).set("Cookie", cookie);
    expect(cross.status).toBe(404);
    const self = await request(app).delete(`/api/trips/${trip.id}/members/${join.body.member.id}`).set("Cookie", guestCookie);
    expect(self.status).toBe(204);
  });

  it("lists only the caller's trips and patches a trip", async () => {
    const { trip, cookie } = await createTrip();
    const list = await request(app).get("/api/trips").set("Cookie", cookie);
    expect(list.body.trips.map((t: { trip: { id: string } }) => t.trip.id)).toEqual([trip.id]);
    const patched = await request(app).patch(`/api/trips/${trip.id}`).set("Cookie", cookie).send({ name: "Porto" });
    expect(patched.body.trip.name).toBe("Porto");
  });
});
