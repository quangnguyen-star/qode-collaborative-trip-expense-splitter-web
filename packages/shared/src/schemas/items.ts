import { z } from "zod";

export const ItemKindSchema = z.enum(["activity", "restaurant", "stay", "other"]);
export const ItemStatusSchema = z.enum(["proposed", "confirmed"]);

const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((u) => /^https?:\/\//i.test(u), { message: "Only http(s) links are allowed" });

export const ItemLinkInputSchema = z.object({ url: httpUrl, label: z.string().trim().max(120).optional() });
export type ItemLinkInput = z.infer<typeof ItemLinkInputSchema>;

export const ItemLinkSchema = z.object({
  id: z.string().uuid(),
  itemId: z.string().uuid(),
  url: z.string(),
  label: z.string().nullable(),
});
export type ItemLink = z.infer<typeof ItemLinkSchema>;

export const CreateItemRequestSchema = z.object({
  kind: ItemKindSchema,
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(2000).optional(),
  dayDate: z.string().optional(),
  links: z.array(ItemLinkInputSchema).max(10).optional(),
});
export type CreateItemRequest = z.infer<typeof CreateItemRequestSchema>;

export const UpdateItemRequestSchema = CreateItemRequestSchema.partial().extend({
  status: ItemStatusSchema.optional(),
  position: z.number().int().optional(),
});
export type UpdateItemRequest = z.infer<typeof UpdateItemRequestSchema>;

export const ItemSchema = z.object({
  id: z.string().uuid(),
  tripId: z.string().uuid(),
  kind: ItemKindSchema,
  title: z.string(),
  notes: z.string().nullable(),
  dayDate: z.string().nullable(),
  position: z.number().int(),
  status: ItemStatusSchema,
  createdBy: z.string().uuid(),
  createdAt: z.string(),
  links: z.array(ItemLinkSchema),
  upCount: z.number().int().nonnegative(),
  downCount: z.number().int().nonnegative(),
  myVote: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});
export type Item = z.infer<typeof ItemSchema>;

export const VoteRequestSchema = z.object({ value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) });
export type VoteRequest = z.infer<typeof VoteRequestSchema>;
