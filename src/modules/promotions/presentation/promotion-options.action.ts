"use server";
import { createPromotionsRepository } from "../promotions.composition.server";
export async function getPromotionOptions(itemId: string) { return createPromotionsRepository().getOptions(itemId); }

export async function quotePromotionPrice(itemId: string, price: number) {
  try {
    if (!/^MLA\d+$/.test(itemId) || !Number.isFinite(price) || price <= 0) {
      return { ok: false, reason: "publication" } as const;
    }
    return await createPromotionsRepository().quotePrice(itemId, price);
  } catch {
    return { ok: false, reason: "connection" } as const;
  }
}
