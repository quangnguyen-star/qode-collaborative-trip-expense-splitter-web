import { z } from "zod";

export const SplitModeSchema = z.enum(["equal", "exact"]);

export const ExpenseShareInputSchema = z.object({
  memberId: z.string().uuid(),
  shareCents: z.number().int().nonnegative(),
});
export type ExpenseShareInput = z.infer<typeof ExpenseShareInputSchema>;

export const CurrencyCodeSchema = z.string().regex(/^[A-Z]{3}$/);

// "1 unit of expense currency = X base units", up to 6 decimals.
export const FxRateStringSchema = z
  .string()
  .regex(/^\d{1,9}(\.\d{1,6})?$/)
  .refine((v) => Number(v) > 0, { message: "rate must be greater than 0" });

export const ReceiptSchema = z.object({
  name: z.string(),
  mime: z.string(),
  size: z.number().int().nonnegative(),
});
export type Receipt = z.infer<typeof ReceiptSchema>;

export const CreateExpenseRequestSchema = z.object({
  description: z.string().trim().min(1).max(200),
  currency: CurrencyCodeSchema.optional(),
  fxRate: FxRateStringSchema.optional(),
  // ORIGINAL amount in `currency` minor units (trip currency when currency is omitted).
  amountCents: z.number().int().positive(),
  paidBy: z.string().uuid(),
  splitMode: SplitModeSchema,
  shares: z.array(ExpenseShareInputSchema).min(1),
});
export type CreateExpenseRequest = z.infer<typeof CreateExpenseRequestSchema>;

export const ExpenseSchema = z.object({
  id: z.string().uuid(),
  tripId: z.string().uuid(),
  description: z.string(),
  amountCents: z.number().int().positive(),
  paidBy: z.string().uuid(),
  splitMode: SplitModeSchema,
  currency: z.string(),
  originalAmountCents: z.number().int().positive(),
  fxRate: z.string(),
  baseCurrency: z.string(),
  receipt: ReceiptSchema.nullable(),
  createdBy: z.string().uuid(),
  createdAt: z.string(),
  shares: z.array(ExpenseShareInputSchema),
});
export type Expense = z.infer<typeof ExpenseSchema>;

export const TransferSchema = z.object({
  from: z.string().uuid(),
  to: z.string().uuid(),
  amountCents: z.number().int().positive(),
});
export type Transfer = z.infer<typeof TransferSchema>;

export const BalancesSchema = z.object({
  net: z.record(z.string(), z.number().int()),
  transfers: z.array(TransferSchema),
});
export type Balances = z.infer<typeof BalancesSchema>;

export const CreatePaymentRequestSchema = z.object({
  fromMember: z.string().uuid(),
  toMember: z.string().uuid(),
  amountCents: z.number().int().positive(),
});
export type CreatePaymentRequest = z.infer<typeof CreatePaymentRequestSchema>;

export const PaymentSchema = CreatePaymentRequestSchema.extend({
  id: z.string().uuid(),
  tripId: z.string().uuid(),
  createdAt: z.string(),
});
export type Payment = z.infer<typeof PaymentSchema>;

export const UpdateExpenseRequestSchema = CreateExpenseRequestSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: "no fields to update" },
);
export type UpdateExpenseRequest = z.infer<typeof UpdateExpenseRequestSchema>;

export const ExpenseWithPermissionSchema = ExpenseSchema.extend({
  canEdit: z.boolean(),
  updatedAt: z.string().nullable(),
  updatedBy: z.string().uuid().nullable(),
});
export type ExpenseWithPermission = z.infer<typeof ExpenseWithPermissionSchema>;
