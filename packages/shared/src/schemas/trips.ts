import { z } from "zod";

export const TripSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  destination: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  currency: z.string(),
  inviteToken: z.string(),
  createdBy: z.string(),
  createdAt: z.string(),
});
export type Trip = z.infer<typeof TripSchema>;

export const MemberSchema = z.object({
  id: z.string().uuid(),
  tripId: z.string().uuid(),
  displayName: z.string(),
  role: z.enum(["owner", "member"]),
  createdAt: z.string(),
});
export type Member = z.infer<typeof MemberSchema>;

export const CreateTripRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  currency: z.string().trim().length(3).transform((c) => c.toUpperCase()),
  ownerName: z.string().trim().min(1).max(80),
});
export type CreateTripRequest = z.infer<typeof CreateTripRequestSchema>;

export const CreateTripResponseSchema = z.object({ trip: TripSchema, member: MemberSchema });
export type CreateTripResponse = z.infer<typeof CreateTripResponseSchema>;

export const InviteInfoSchema = z.object({ tripName: z.string(), memberCount: z.number().int().nonnegative() });
export type InviteInfo = z.infer<typeof InviteInfoSchema>;

export const JoinTripRequestSchema = z.object({ displayName: z.string().trim().min(1).max(80) });
export type JoinTripRequest = z.infer<typeof JoinTripRequestSchema>;

export const JoinTripResponseSchema = z.object({ trip: TripSchema, member: MemberSchema });
export type JoinTripResponse = z.infer<typeof JoinTripResponseSchema>;

export const LockTripRequestSchema = z.object({ locked: z.boolean() });
export type LockTripRequest = z.infer<typeof LockTripRequestSchema>;
