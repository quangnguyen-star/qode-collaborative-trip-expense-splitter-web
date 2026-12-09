import { z } from "zod";

export const ActivityTypeSchema = z.enum([
  "expense.created",
  "expense.updated",
  "expense.deleted",
  "member.joined",
  "member.left",
  "member.removed",
  "payment.created",
  "trip.locked",
  "trip.unlocked",
]);
export type ActivityType = z.infer<typeof ActivityTypeSchema>;

const ExpenseData = z.object({
  description: z.string(),
  amountCents: z.number().int(),
  currency: z.string(),
  originalAmountCents: z.number().int().nullable(),
});
const MemberData = z.object({ memberName: z.string() });
const PaymentData = z.object({
  fromName: z.string(),
  toName: z.string(),
  amountCents: z.number().int(),
});
const EmptyData = z.object({});

const base = {
  id: z.string(),
  actorId: z.string().nullable(),
  actorName: z.string(),
  createdAt: z.string(),
};

export const ActivityEventSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("expense.created"), data: ExpenseData }),
  z.object({ ...base, type: z.literal("expense.updated"), data: ExpenseData }),
  z.object({ ...base, type: z.literal("expense.deleted"), data: ExpenseData }),
  z.object({ ...base, type: z.literal("member.joined"), data: MemberData }),
  z.object({ ...base, type: z.literal("member.left"), data: MemberData }),
  z.object({ ...base, type: z.literal("member.removed"), data: MemberData }),
  z.object({ ...base, type: z.literal("payment.created"), data: PaymentData }),
  z.object({ ...base, type: z.literal("trip.locked"), data: EmptyData }),
  z.object({ ...base, type: z.literal("trip.unlocked"), data: EmptyData }),
]);
export type ActivityEvent = z.infer<typeof ActivityEventSchema>;

export const ActivityPageSchema = z.object({
  events: z.array(ActivityEventSchema),
  nextCursor: z.string().nullable(),
});
export type ActivityPage = z.infer<typeof ActivityPageSchema>;

export const NotificationPrefsSchema = z.object({
  email: z.string().nullable(),
  dailySummary: z.boolean(),
});
export type NotificationPrefs = z.infer<typeof NotificationPrefsSchema>;

export const UpdateNotificationPrefsRequestSchema = z.object({
  email: z.string().trim().email().max(254).nullable(),
  dailySummary: z.boolean(),
});
export type UpdateNotificationPrefsRequest = z.infer<typeof UpdateNotificationPrefsRequestSchema>;

export const SendSummaryResponseSchema = z.object({
  sent: z.boolean(),
  eventCount: z.number().int(),
});
export type SendSummaryResponse = z.infer<typeof SendSummaryResponseSchema>;
