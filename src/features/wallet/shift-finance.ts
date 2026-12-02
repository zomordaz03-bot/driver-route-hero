import { z } from "zod";

const money = z.number().int().nonnegative().transform((value) => value / 100);
const fundingSchema = z.object({
  requiredAmount: money,
  operationsAdvanced: money,
  personalPaid: money,
});
const shiftSchema = z.object({
  shiftId: z.string().min(1),
  kioskOrderCount: z.number().int().nonnegative(),
  martOrderCount: z.number().int().nonnegative(),
  personalPurchases: money,
  operationsAdvances: money,
  cashCollected: money,
  companyDue: money,
  riderReimbursement: money,
});
export type PurchaseFunding = z.output<typeof fundingSchema>;
export type ShiftFinance = z.output<typeof shiftSchema>;

/** Missing/incomplete money must remain unavailable, never silently become zero. */
export function mapPurchaseFunding(raw: unknown): PurchaseFunding | undefined {
  const result = fundingSchema.safeParse(raw);
  return result.success ? result.data : undefined;
}
export function mapShiftFinance(raw: unknown): ShiftFinance | undefined {
  const result = shiftSchema.safeParse(raw);
  return result.success ? result.data : undefined;
}