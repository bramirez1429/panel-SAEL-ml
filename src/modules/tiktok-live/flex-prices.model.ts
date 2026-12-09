import { z } from "zod";

export const flexPriceSchema = z.object({
  position: z.number().int().positive(),
  zone: z.enum(["CABA", "ZONA 1", "ZONA 2", "ZONA 3"]),
  locality: z.string(),
  amount: z.number().min(0),
  revision: z.number().int().nonnegative(),
});
export const flexPricesSchema = z.object({
  canEdit: z.boolean(),
  rows: z.array(flexPriceSchema),
});
export type FlexPrice = z.infer<typeof flexPriceSchema>;
export type FlexPrices = z.infer<typeof flexPricesSchema>;
