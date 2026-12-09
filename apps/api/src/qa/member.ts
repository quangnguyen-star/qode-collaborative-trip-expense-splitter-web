import { createHash } from "node:crypto";
import { db, members, trips } from "@scaffold/db";
import { issueSession, newId, randomToken } from "../auth";

const QA_EMAIL = /^qa\+[^@\s]+@[^@\s]+$/i;

export function assertQaEmail(email: string | undefined): string {
  if (!email || !QA_EMAIL.test(email)) throw new Error("the email must be a qa+* address");
  return email.toLowerCase();
}

/** Stable ids per QA email, so bin/qa-login can name the trip's cookie without asking the database. */
export const qaTripId = (email: string) => `qa-${createHash("sha256").update(email).digest("hex").slice(0, 24)}`;
const qaMemberId = (email: string) => {
  const h = createHash("sha256").update(email).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

/**
 * Finds or creates the QA user's own trip with them as its owner, rotates the member's session
 * secret the way a fresh sign-in does, and returns the signed cookie value for that trip.
 */
export async function mintQaSession(email: string, tripName: string) {
  const tripId = qaTripId(email);
  const memberId = qaMemberId(email);
  const { cookieValue, secretHash } = issueSession(memberId);
  await db.transaction(async (tx) => {
    await tx
      .insert(trips)
      .values({ id: tripId, name: tripName, currency: "USD", inviteToken: randomToken(), createdBy: memberId })
      .onConflictDoNothing();
    await tx
      .insert(members)
      .values({ id: memberId, tripId, displayName: email, role: "owner", sessionSecretHash: secretHash })
      .onConflictDoUpdate({ target: members.id, set: { sessionSecretHash: secretHash } });
  });
  return { tripId, memberId, cookieValue };
}

/** Adds a second, ordinary member to a trip and returns their id. */
export async function addQaMember(tripId: string, displayName: string) {
  const id = newId();
  await db.insert(members).values({ id, tripId, displayName, role: "member", sessionSecretHash: issueSession(id).secretHash });
  return id;
}

/** Creates a trip the QA user is not a member of, owned by a member of its own, and returns its id. */
export async function createOtherQaTrip(name: string) {
  const tripId = newId();
  const ownerId = newId();
  await db.transaction(async (tx) => {
    await tx.insert(trips).values({ id: tripId, name, currency: "USD", inviteToken: randomToken(), createdBy: ownerId });
    await tx
      .insert(members)
      .values({ id: ownerId, tripId, displayName: `${name} owner`, role: "owner", sessionSecretHash: issueSession(ownerId).secretHash });
  });
  return tripId;
}
