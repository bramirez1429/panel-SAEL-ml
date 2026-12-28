import type { PublicationEditTarget } from "@/modules/publications/domain/publication-edit.repository";
import type { TiendanubeProductVariant } from "@/modules/tiendanube/domain/tiendanube-products.model";
import type { PublicationWorkspaceSelection } from "../domain/publication-workspace.model";
import { resolvePublicationSize } from "@/shared/lib/publication-size";

type Attributes = { color: string | null; size: string | null };
type Source = Attributes & {
  target: PublicationEditTarget;
  sku: string | null;
  stock: number | null;
  price: number | null;
  title: string;
};
export type SkuRow = {
  key: string;
  ml?: Source;
  tn?: TiendanubeProductVariant;
  ambiguous: boolean;
};

const normalize = (value: string | null) => (value ?? "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();

function pairKey({ color, size }: Attributes) {
  const tone = normalize(color).replace(/^(BLANC|NEGR|ROJ)A$/, "$1O");
  const fit = normalize(size).replace(/^XXL$/, "2XL").replace(/^XXXL$/, "3XL");
  return tone && fit ? JSON.stringify([tone, fit]) : "";
}

function sources(selection: PublicationWorkspaceSelection): Source[] {
  const items = selection.type === "family" ? selection.children : [selection.publication];
  return items.flatMap<Source>(item => {
    const { itemId, title } = item;
    if (item.legacyVariations?.length) {
      return item.legacyVariations.map(v => ({
        title, sku: v.sku, stock: v.stock, price: v.price, color: v.color, size: v.size,
        target: { type: "legacy" as const, itemId, variationId: v.variationId },
      }));
    }
    const familyId = selection.type === "family" ? selection.familyId : item.familyId;
    return [{
      title, sku: item.sku, stock: item.stock, price: item.standardPrice ?? item.price,
      size: resolvePublicationSize(item),
      color: item.attributes?.find(a => /^(COLOR|COLOUR)$/i.test(a.id) || /^color$/i.test(a.name ?? ""))?.value ?? null,
      target: familyId ? { type: "family", familyId, itemId } : { type: "legacy", itemId, variationId: null },
    }];
  });
}

export function matchVariants(selection: PublicationWorkspaceSelection, variants: readonly TiendanubeProductVariant[]): SkuRow[] {
  const items = sources(selection);
  const used = new Set<string>();
  const rows: SkuRow[] = items.map(ml => {
    const key = pairKey(ml);
    const matches = key ? variants.filter(v => pairKey(v) === key) : [];
    const ambiguous = matches.length > 1 || (!!key && items.filter(v => pairKey(v) === key).length > 1);
    const tn = ambiguous ? undefined : matches[0];
    if (tn) used.add(tn.id);
    const id = ml.target.itemId + (ml.target.type === "legacy" ? "-" + ml.target.variationId : "");
    return { key: id, ml, tn, ambiguous };
  });
  for (const tn of variants) {
    if (!used.has(tn.id)) rows.push({ key: "tn-" + tn.id, tn, ambiguous: false });
  }
  return rows;
}

export function mlVariantId(row: SkuRow) {
  const target = row.ml?.target;
  if (!target) return null;
  return target.type === "legacy" && target.variationId != null
    ? String(target.variationId)
    : target.itemId;
}

export function sameCatalog(rows: SkuRow[], fresh: SkuRow[]) {
  const snapshot = (list: SkuRow[]) => list.flatMap(row => {
    const values: string[] = [];
    if (row.ml) values.push(JSON.stringify(["ML", row.ml.target, row.ml.sku, row.ml.color, row.ml.size]));
    if (row.tn) values.push(JSON.stringify(["TN", row.tn.id, row.tn.sku, row.tn.color, row.tn.size]));
    return values;
  }).sort();
  return JSON.stringify(snapshot(rows)) === JSON.stringify(snapshot(fresh));
}

export function isDuplicate(row: SkuRow, rows: SkuRow[], value = row.ml?.sku) {
  const sku = normalize(value ?? null);
  return !!sku && rows.some(other => other.key !== row.key &&
    [other.ml?.sku, other.tn?.sku].some(code => normalize(code ?? null) === sku));
}

export function needsUpdate(row: SkuRow) {
  const sku = row.ml?.sku?.trim();
  return !!(sku && row.ml && row.tn && !row.ambiguous && pairKey(row.ml) && pairKey(row.ml) === pairKey(row.tn) && sku !== row.tn.sku);
}
