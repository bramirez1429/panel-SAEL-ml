import { describe, expect, it } from "vitest";
import type { PublicationWorkspaceItem } from "../domain/publication-workspace.model";
import { matchVariants, needsUpdate, isDuplicate } from "./sku-link";

const item: PublicationWorkspaceItem = {
  itemId: "MLA123", familyId: "999", title: "Remera mujer", imageUrl: null, thumbnailUrl: null,
  model: "VARIANT_PRICING", sku: "LOVE-BLA-S", status: "active", stock: 2, sold: 0,
  price: 100, standardPrice: null, regularPrice: null, currency: "ARS", listingTypeId: null,
  hasActivePromotion: false, promotionDiscountPercent: null, installmentLabel: null,
  attributes: [{ id: "COLOR", name: "Color", value: "Blanca" }, { id: "SIZE", name: "Talle", value: "S" }],
};
const selection = { type: "publication" as const, publication: item };
const variant = { id: "54", color: "blanco", size: "s", sku: "OTRO", stock: 1, price: 100, promotionalPrice: null };

describe("Vinculación SKU", () => {
  it("prioriza ML y conserva los originales aunque el orden sea distinto", () => {
    const rows = matchVariants(selection, [{ ...variant, id: "55", size: "M" }, variant]);
    expect(rows[0]).toMatchObject({ value: item.sku, tn: { id: "54", sku: "OTRO" } });
    expect(rows.filter(needsUpdate)).toHaveLength(1);
  });
  it("usa el SKU de TN cuando ML está vacío", () => {
    expect(matchVariants({ ...selection, publication: { ...item, sku: null } }, [variant])[0]?.value).toBe("OTRO");
  });
  it("no escribe sobre coincidencias ambiguas o sin talle", () => {
    expect(matchVariants(selection, [variant, { ...variant, id: "55" }]).some(needsUpdate)).toBe(false);
    expect(matchVariants(selection, [{ ...variant, size: null }]).some(needsUpdate)).toBe(false);
  });
  it("detecta códigos de otra variante aunque falte su par", () => {
    const rows = matchVariants(selection, [variant, { ...variant, size: "M", id: "55", sku: "love-bla-s" }]);
    expect(rows.some(row => isDuplicate(row, rows))).toBe(true);
  });
  it("no reescribe códigos iguales", () => {
    expect(matchVariants(selection, [{ ...variant, sku: item.sku }]).some(needsUpdate)).toBe(false);
  });
});
