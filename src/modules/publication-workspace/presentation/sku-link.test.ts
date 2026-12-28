import { describe, expect, it } from "vitest";
import type { PublicationWorkspaceItem } from "../domain/publication-workspace.model";
import { pairVariant, sameCatalog, suggestPair, matchVariants, needsUpdate, isDuplicate } from "./sku-link";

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

  it("permite corregir el talle para vincular sin alterar los atributos originales", () => {
    const rows = matchVariants(selection, [{ ...variant, size: "M" }]);
    const first = rows[0]!;
    const paired = suggestPair(rows, { ...first, size: "M" });
    expect(paired).toHaveLength(1);
    expect(paired[0]).toMatchObject({ ml: { size: "S" }, tn: { size: "M" } });
    expect(sameCatalog(paired, rows)).toBe(true);
    expect(sameCatalog(paired, matchVariants(selection, [{ ...variant, size: "M", sku: "NUEVO" }]))).toBe(false);
    expect(pairVariant(paired, first.key, "")).toHaveLength(2);
  });

  it("no asigna una variante ya usada a otra fila", () => {
    const rows = matchVariants({ type: "family", familyId: "999", familyName: null, imageUrl: null,
      children: [item, { ...item, itemId: "MLA555" }] }, [variant]);
    const linked = pairVariant(rows, "MLA123", variant.id);
    expect(pairVariant(linked, "MLA555", variant.id)).toBe(linked);
  });

  it("propone el SKU de ML para una variante TN sin código y permite editarlo", () => {
    const rows = matchVariants(selection, [{ ...variant, sku: null }]);
    const row = rows[0]!;
    expect(row.value).toBe(item.sku);
    expect(needsUpdate(row)).toBe(true);
    expect(needsUpdate({ ...row, value: "  " })).toBe(false);
    expect(needsUpdate({ ...row, value: "NUEVO" })).toBe(true);
  });

  it("mantiene el código escrito al elegir la variante TN por ID", () => {
    const rows = matchVariants(selection, [{ ...variant, size: "XL", sku: null }]);
    const edited = rows.map(row => row.ml ? { ...row, edited: true, value: "ROJO-XL" } : row);
    expect(edited.some(needsUpdate)).toBe(false);
    const linked = pairVariant(edited, "MLA123", variant.id);
    expect(linked[0]?.value).toBe("ROJO-XL");
    expect(linked.filter(needsUpdate)).toHaveLength(1);
  });
});
