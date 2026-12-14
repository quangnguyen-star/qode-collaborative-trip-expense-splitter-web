import { readFileSync } from "node:fs";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { db, members } from "@scaffold/db";
import { eq } from "drizzle-orm";
import type { CookieOptions, NextFunction, Request, RequestHandler, Response } from "express";

export type SessionMember = typeof members.$inferSelect;

declare module "express-serve-static-core" {
  interface Request {
    member?: SessionMember;
  }
}

const COOKIE_PREFIX = "trip_session_";
const COOKIE_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;

/** The key the container's entrypoint generates when it is started without SESSION_SECRET. */
function generatedKey(): string | undefined {
  try {
    return readFileSync(process.env.SESSION_SECRET_FILE ?? "/app/.session-secret", "utf8").trim() || undefined;
  } catch {
    return undefined;
  }
}

export function signingKey(): string {
  const key = process.env.SESSION_SECRET || generatedKey();
  if (key) return key;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is not set: signed session cookies cannot be issued.");
  }
  return "dev-only-session-key";
}

const sign = (payload: string) => createHmac("sha256", signingKey()).update(payload).digest("base64url");
export const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex");

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export const cookieName = (tripId: string) => `${COOKIE_PREFIX}${tripId}`;

/** Random token with 192 bits of entropy, URL-safe. */
export const randomToken = () => randomBytes(24).toString("base64url");
export const newId = () => randomUUID();

/** Issues a member's signed cookie value and the secret hash to store on the member row. */
export function issueSession(memberId: string) {
  const secret = randomToken();
  const payload = `${memberId}.${secret}`;
  return { cookieValue: `${payload}.${sign(payload)}`, secretHash: hashSecret(secret) };
}

/** Sets the signed session cookie for a member and returns the secret hash to store on the member row. */
export function startSession(res: Response, tripId: string, memberId: string) {
  const { cookieValue, secretHash } = issueSession(memberId);
  const options: CookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_MS,
  };
  res.cookie(cookieName(tripId), cookieValue, options);
  return secretHash;
}

export function clearSession(res: Response, tripId: string) {
  res.clearCookie(cookieName(tripId), { path: "/" });
}

/** Returns the claimed member id and secret from a cookie value, or null if the signature is bad. */
function readCookie(value: unknown): { memberId: string; secret: string } | null {
  if (typeof value !== "string") return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [memberId, secret, sig] = parts as [string, string, string];
  if (!safeEqual(sig, sign(`${memberId}.${secret}`))) return null;
  return { memberId, secret };
}

/** Resolves the member that a trip's cookie authenticates, or null. */
export async function memberFromCookies(req: Request, tripId: string): Promise<SessionMember | null> {
  const claim = readCookie(req.cookies?.[cookieName(tripId)]);
  if (!claim) return null;
  const [member] = await db.select().from(members).where(eq(members.id, claim.memberId));
  if (!member || member.removedAt || member.tripId !== tripId) return null;
  return safeEqual(member.sessionSecretHash, hashSecret(claim.secret)) ? member : null;
}

/** Trip ids that the request carries a session cookie for (not yet verified). */
export function sessionTripIds(req: Request): string[] {
  return Object.keys(req.cookies ?? {})
    .filter((k) => k.startsWith(COOKIE_PREFIX))
    .map((k) => k.slice(COOKIE_PREFIX.length));
}

/**
 * Guards a /trips/:id/** route: 401 without any session, 403 when the caller has no valid
 * session for this trip. Sets req.member. `param` is the route param holding the trip id.
 */
export function requireMember(param = "id"): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const tripId = req.params[param];
    if (typeof tripId !== "string") {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const member = await memberFromCookies(req, tripId);
    if (!member) {
      if (sessionTripIds(req).length === 0) res.status(401).json({ error: "unauthorized" });
      else res.status(403).json({ error: "forbidden" });
      return;
    }
    req.member = member;
    next();
  };
}
