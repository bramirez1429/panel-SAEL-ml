import { describe, expect, it } from "vitest";
import type { PublicationWorkspaceItem } from "../domain/publication-workspace.model";
import { mlVariantId, sameCatalog, matchVariants, needsUpdate, isDuplicate } from "./sku-link";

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
    expect(rows[0]).toMatchObject({ ml: { sku: item.sku }, tn: { id: "54", sku: "OTRO" } });
    expect(rows.filter(needsUpdate)).toHaveLength(1);
  });
  it("no ofrece copiar en sentido inverso si ML no tiene SKU", () => {
    const rows = matchVariants({ ...selection, publication: { ...item, sku: null } }, [variant]);
    expect(rows.some(needsUpdate)).toBe(false);
    expect(rows[0]?.tn?.sku).toBe("OTRO");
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

  it("expone los dos identificadores de la variante y conserva el SKU original", () => {
    const rows = matchVariants(selection, [variant]);
    const row = rows[0]!;
    expect(mlVariantId(row)).toBe("MLA123");
    expect(row.tn?.id).toBe("54");
    expect(needsUpdate(row)).toBe(true);
    expect(sameCatalog(rows, matchVariants(selection, [{ ...variant, sku: "NUEVO" }]))).toBe(false);
    expect(mlVariantId({ ...row, ml: { ...row.ml!, target: {
      type: "legacy", itemId: "MLA123", variationId: 987,
    } } })).toBe("987");
  });

  it("no asigna una variante a dos publicaciones del mismo color y talle", () => {
    const rows = matchVariants({ type: "family", familyId: "999", familyName: null, imageUrl: null,
      children: [item, { ...item, itemId: "MLA555" }] }, [variant]);
    expect(rows.some(needsUpdate)).toBe(false);
  });

  it("permite copiar ML a TN cuando TN está vacío", () => {
    expect(matchVariants(selection, [{ ...variant, sku: null }]).some(needsUpdate)).toBe(true);
  });

  it("no vincula otro talle aunque coincida el SKU", () => {
    const rows = matchVariants(selection, [{ ...variant, size: "XL", sku: item.sku }]);
    expect(rows).toHaveLength(2);
    expect(rows.some(needsUpdate)).toBe(false);
  });
});
