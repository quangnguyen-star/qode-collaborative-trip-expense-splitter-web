import {
  UpdateNotificationPrefsRequestSchema,
  type NotificationPrefs,
  type SendSummaryResponse,
} from "@scaffold/shared";
import { db, members } from "@scaffold/db";
import { eq } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { requireMember } from "../auth";
import { getMailer } from "./mailer";
import { now, releaseThrottle, sendSummaryNow, throttled } from "./service";

export { runDailyDigest, startDigestScheduler } from "./service";

export const notificationsRouter = Router();

const prefsOf = (m: { email: string | null; digestEnabled: boolean }): NotificationPrefs => ({
  email: m.email,
  dailySummary: m.digestEnabled,
});

notificationsRouter.get("/trips/:id/notifications", requireMember(), (req: Request, res: Response) => {
  res.json(prefsOf(req.member!));
});

notificationsRouter.put("/trips/:id/notifications", requireMember(), async (req: Request, res: Response) => {
  const parsed = UpdateNotificationPrefsRequestSchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json({ error: "invalid_request", issues: parsed.error.issues });
  const { email, dailySummary } = parsed.data;
  if (dailySummary && !email) return void res.status(400).json({ error: "email_required" });
  const [updated] = await db
    .update(members)
    .set({ email, digestEnabled: dailySummary })
    .where(eq(members.id, req.member!.id))
    .returning();
  res.json(prefsOf(updated ?? { email, digestEnabled: dailySummary }));
});

notificationsRouter.post(
  "/trips/:id/notifications/send-summary",
  requireMember(),
  async (req: Request, res: Response) => {
    const mailer = await getMailer();
    if (!mailer) return void res.status(503).json({ error: "email_unavailable" });
    const member = req.member!;
    if (!member.email) return void res.status(409).json({ error: "no_email" });
    const at = now();
    if (throttled(member.id, at)) return void res.status(429).json({ error: "throttled" });
    try {
      const body: SendSummaryResponse = await sendSummaryNow(mailer, member, at);
      res.json(body);
    } catch (e) {
      releaseThrottle(member.id);
      console.error(`send-summary failed for member ${member.id}: ${(e as Error).message}`);
      res.status(503).json({ error: "email_unavailable" });
    }
  },
);
