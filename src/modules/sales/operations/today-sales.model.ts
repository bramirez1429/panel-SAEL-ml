import { z } from "zod";

export const todaySalesSchema = z.object({
  today: z.string(),
  fetchedAt: z.string(),
  orders: z.array(z.object({
    orderId: z.string(), soldAt: z.string(), title: z.string(),
    quantity: z.number().int().positive(), unread: z.boolean(),
  })),
});
export type TodaySales = z.infer<typeof todaySalesSchema>;
export const readTodaySalesSchema = z.object({ read: z.array(z.string()) });
