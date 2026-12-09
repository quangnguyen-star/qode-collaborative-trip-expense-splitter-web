import { activityEvents, db, members } from "@scaffold/db";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app";
import { newId } from "../auth";
import { FakeMailer, setMailer } from "./mailer";
import { resetThrottle, runDailyDigest, setClock } from "./service";

describe.skipIf(!process.env.DATABASE_URL)("email digest", () => {
  const app = createApp();
  const mailer = new FakeMailer();
  beforeAll(() => setMailer(mailer));
  afterAll(() => {
    setMailer(null);
    setClock(null);
  });
  beforeEach(() => {
    mailer.clear();
    resetThrottle();
    setClock(null);
  });

  async function setup() {
    const name = `Rome-${newId().slice(0, 8)}`;
    const created = await request(app).post("/api/trips").send({ name, currency: "eur", ownerName: "Ann" });
    const trip = created.body.trip;
    const ann = { member: created.body.member, cookie: created.headers["set-cookie"] as unknown as string[] };
    const joined = await request(app).post(`/api/invites/${trip.inviteToken}/join`).send({ displayName: "Bob" });
    const bob = { member: joined.body.member, cookie: joined.headers["set-cookie"] as unknown as string[] };
    // Joining records member.joined events; start from an empty stream for this trip so the
    // events each test inserts are the only ones after the members' join-time cursors.
    await db.delete(activityEvents).where(eq(activityEvents.tripId, trip.id));
    return { trip, ann, bob };
  }
  const mailsFor = (trip: { name: string }) => mailer.sent.filter((m) => m.subject.includes(trip.name));
  const prefs = (tripId: string, cookie: string[], body: unknown) =>
    request(app).put(`/api/trips/${tripId}/notifications`).set("Cookie", cookie).send(body as object);
  const event = (tripId: string, createdAt: Date) =>
    db.insert(activityEvents).values({
      id: newId(),
      tripId,
      actorId: null,
      actorName: "Bob",
      type: "expense.created",
      data: { description: "Dinner", amountCents: 3000, currency: "", originalAmountCents: null },
      createdAt,
    });

  it("saves and reads preferences for the caller only", async () => {
    const { trip, ann, bob } = await setup();
    expect((await prefs(trip.id, ann.cookie, { email: null, dailySummary: true })).status).toBe(400);
    const saved = await prefs(trip.id, ann.cookie, { email: "ann@example.test", dailySummary: true });
    expect(saved.body).toEqual({ email: "ann@example.test", dailySummary: true });
    const mine = await request(app).get(`/api/trips/${trip.id}/notifications`).set("Cookie", ann.cookie);
    expect(mine.body.email).toBe("ann@example.test");
    const theirs = await request(app).get(`/api/trips/${trip.id}/notifications`).set("Cookie", bob.cookie);
    expect(theirs.body).toEqual({ email: null, dailySummary: false });
    expect((await request(app).get(`/api/trips/${trip.id}/notifications`)).status).toBe(401);
  });

  it("send-now emails only the caller, advances the cursor and throttles", async () => {
    const { trip, ann, bob } = await setup();
    const url = `/api/trips/${trip.id}/notifications/send-summary`;
    expect((await request(app).post(url).set("Cookie", ann.cookie)).body).toEqual({ error: "no_email" });
    await prefs(trip.id, ann.cookie, { email: "ann@example.test", dailySummary: false });
    await prefs(trip.id, bob.cookie, { email: "bob@example.test", dailySummary: false });
    await event(trip.id, new Date(Date.now() + 1000));

    const t0 = new Date(Date.now() + 60_000);
    setClock(() => t0);
    const first = await request(app).post(url).set("Cookie", ann.cookie);
    expect(first.body).toEqual({ sent: true, eventCount: 1 });
    expect(mailsFor(trip)).toHaveLength(1);
    const mail = mailsFor(trip)[0]!;
    expect(mail.to).toBe("ann@example.test");
    expect(mail.text).toContain("Bob added the expense");
    expect(mail.text).not.toContain("bob@example.test");

    expect((await request(app).post(url).set("Cookie", ann.cookie)).status).toBe(429);
    setClock(() => new Date(t0.getTime() + 61_000));
    expect((await request(app).post(url).set("Cookie", ann.cookie)).body).toEqual({ sent: false, eventCount: 0 });
    expect(mailsFor(trip)).toHaveLength(1);
  });

  it("a failed send does not start the cooldown", async () => {
    const { trip, ann } = await setup();
    const url = `/api/trips/${trip.id}/notifications/send-summary`;
    await prefs(trip.id, ann.cookie, { email: "ann@example.test", dailySummary: false });
    await event(trip.id, new Date(Date.now() + 1000));
    setClock(() => new Date(Date.now() + 60_000));
    mailer.failWith = new Error("smtp down");
    expect((await request(app).post(url).set("Cookie", ann.cookie)).status).toBe(503);
    mailer.failWith = null;
    expect((await request(app).post(url).set("Cookie", ann.cookie)).body).toEqual({ sent: true, eventCount: 1 });
  });

  it("returns 503 without a mailer", async () => {
    const { trip, ann } = await setup();
    setMailer(null);
    vi.stubEnv("SMTP_URL", "");
    vi.stubEnv("SMTP_HOST", "");
    try {
      const res = await request(app).post(`/api/trips/${trip.id}/notifications/send-summary`).set("Cookie", ann.cookie);
      expect(res.status).toBe(503);
      expect(await runDailyDigest()).toBe(0);
    } finally {
      vi.unstubAllEnvs();
      setMailer(mailer);
    }
  });

  it("runDailyDigest emails opted-in members with new events once, even when run concurrently", async () => {
    const { trip, ann, bob } = await setup();
    await prefs(trip.id, ann.cookie, { email: "ann@example.test", dailySummary: true });
    await prefs(trip.id, bob.cookie, { email: "bob@example.test", dailySummary: false });
    const at = new Date(Date.now() + 5000);
    await event(trip.id, new Date(Date.now() + 1000));

    await Promise.all([runDailyDigest(at), runDailyDigest(at)]);
    expect(mailsFor(trip).map((m) => m.to)).toEqual(["ann@example.test"]);
    expect(mailsFor(trip)[0]!.text).not.toContain("bob@example.test");
    await runDailyDigest(at);
    expect(mailsFor(trip)).toHaveLength(1);
    const [row] = await db.select().from(members).where(eq(members.id, ann.member.id));
    expect(row!.lastDigestAt).not.toBeNull();
  });

  it("runDailyDigest skips members with no new events", async () => {
    const { trip, ann } = await setup();
    await prefs(trip.id, ann.cookie, { email: "ann@example.test", dailySummary: true });
    await runDailyDigest(new Date(Date.now() + 5000));
    expect(mailsFor(trip)).toHaveLength(0);
  });
});
