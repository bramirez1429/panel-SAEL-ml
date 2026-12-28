import type { PublicationEditTarget } from "@/modules/publications/domain/publication-edit.repository";
import type { TiendanubeProductVariant } from "@/modules/tiendanube/domain/tiendanube-products.model";
import type { PublicationWorkspaceSelection } from "../domain/publication-workspace.model";
import { resolvePublicationSize } from "@/shared/lib/publication-size";
import { generatePublicationSku } from "@/shared/lib/publication-sku";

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
  value: string;
  ambiguous: boolean;
  manual?: boolean;
  edited?: boolean;
  color?: string;
  size?: string;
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
    return { key: id, ml, tn, ambiguous, value: ml.sku?.trim() || tn?.sku?.trim() || "" };
  });
  for (const tn of variants) {
    if (!used.has(tn.id)) rows.push({ key: "tn-" + tn.id, tn, value: "", ambiguous: false });
  }
  // Una vinculación manual confirmada se reconoce por su SKU único al volver a buscar.
  return rows.reduce((result, row) => {
    const sku = row.ml?.sku;
    if (!sku?.trim() || row.tn || items.filter(item => item.sku === sku).length !== 1) return result;
    const matches = variants.filter(v => v.sku === sku);
    const variant = matches[0];
    return matches.length === 1 && variant && !used.has(variant.id)
      ? pairVariant(result, row.key, variant.id) : result;
  }, rows);
}

export function pairVariant(rows: SkuRow[], key: string, variantId: string): SkuRow[] {
  const source = rows.find(row => row.key === key);
  const candidate = rows.find(row => !row.ml && row.tn?.id === variantId);
  if (!source?.ml || (variantId && !candidate?.tn)) return rows;
  const tn = candidate?.tn;
  const result = rows.filter(row => row !== candidate).map(row => {
    if (row !== source) return row;
    return {
      ...row, tn, manual: true, ambiguous: false,
      value: row.edited ? row.value : row.ml?.sku?.trim() || tn?.sku?.trim() || "",
    };
  });
  if (source.tn) result.push({ key: "tn-" + source.tn.id, tn: source.tn, ambiguous: false, value: "" });
  return result;
}

export function suggestPair(rows: SkuRow[], row: SkuRow) {
  if (!row.ml || row.tn) return rows;
  const key = pairKey({ color: row.color ?? row.ml.color, size: row.size ?? row.ml.size });
  const choices = rows.filter(v => !v.ml && v.tn && key && pairKey(v.tn) === key);
  const id = choices[0]?.tn?.id;
  return choices.length === 1 && id ? pairVariant(rows, row.key, id) : rows;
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

export function generateSku(row: SkuRow) {
  const source = row.ml;
  if (!source) return null;
  return generatePublicationSku({ title: source.title, size: row.size ?? source.size,
    attributes: [{ id: "COLOR", name: "Color", value: row.color ?? source.color }] });
}

export function isDuplicate(row: SkuRow, rows: SkuRow[]) {
  const sku = normalize(row.value);
  return !!sku && rows.some(other => other.key !== row.key &&
    [other.value, other.ml?.sku, other.tn?.sku].some(value => normalize(value ?? null) === sku));
}

export function needsUpdate(row: SkuRow) {
  const sku = row.value.trim();
  return !!(row.ml && row.tn && sku && (sku !== row.ml.sku || sku !== row.tn.sku));
}
