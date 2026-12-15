import type { PublicationDetail } from "../domain/publication.model";
import type {
  FamilyDetailResponseDto,
  PublicationDetailResponseDto,
} from "./publication-detail-response.schema";
import type { FamilyVariantsResponseDto } from "./publication-variants-response.schema";

/** Traduce el detalle real de NestJS al modelo de dominio del frontend. */
export function mapPublicationDetail(
  dto: PublicationDetailResponseDto,
  familyDto?: FamilyDetailResponseDto,
): PublicationDetail {
  const currentPrice = dto.price.current;

  return {
    id: dto.itemId,
    title: dto.title ?? dto.itemId,
    channel: "MERCADO_LIBRE",
    status: dto.status,
    thumbnailUrl: dto.thumbnail,
    permalink: dto.permalink,
    price:
      currentPrice === null
        ? null
        : {
            from: currentPrice,
            to: currentPrice,
            currency: dto.price.currency,
          },
    stock: dto.stock.available,
    sold: dto.stock.sold,
    attributes: dto.attributes.map((attribute) => ({
      id: attribute.id,
      value: attribute.value_name ?? null,
    })),
    group: {
      key: dto.familyId ? `family:${dto.familyId}` : `item:${dto.itemId}`,
      type: dto.model === "VARIANT_PRICING" ? "USER_PRODUCT" : "LEGACY",
      familyId: dto.familyId,
      userProductId:
        dto.userProductId ?? familyDto?.variants[0]?.userProductId ?? null,
      itemId: dto.itemId,
      childrenCount: familyDto?.itemsCount ?? 0,
    },
    variants: familyDto
      ? familyDto.variants.map(mapFamilyVariant)
      : mapLegacyVariations(dto.variations),
  };
}

function mapFamilyVariant(
  variant: FamilyDetailResponseDto["variants"][number],
): PublicationDetail["variants"][number] {
  return {
    id: variant.itemId,
    itemId: variant.itemId,
    userProductId: variant.userProductId,
    label: null,
    title: variant.title,
    thumbnailUrl: variant.thumbnail,
    status: variant.status,
    standardPrice: variant.price.standard ?? null,
    price:
      variant.price.current === null
        ? null
        : {
            amount: variant.price.current,
            currency: variant.price.currency ?? null,
          },
    stock: variant.stock.available,
    sold: variant.stock.sold,
    sku:
      variant.sku?.sellerCustomField?.trim() ||
      readAttributeValue(variant.attributes, "SELLER_SKU"),
    attributes: variant.attributes.map((attribute) => ({
      id: attribute.id,
      value: attribute.value_name ?? null,
    })),
    permalink: variant.permalink,
  };
}

export function mapLegacyVariations(variations: readonly unknown[]): PublicationDetail["variants"] {
  return variations.flatMap((variation) => {
    if (!isRecord(variation)) return [];

    const id = readString(variation.id);
    if (!id) return [];
    const attributes = [
      ...(isRecordArray(variation.attribute_combinations) ? variation.attribute_combinations : []),
      ...(isRecordArray(variation.attributes) ? variation.attributes : []),
    ].flatMap((attribute) => {
          const attributeId = readString(attribute.id);
          return attributeId
            ? [{ id: attributeId, value: readAttributeText(attribute) }]
            : [];
        });
    const price = readNumber(variation.price);

    return [
      {
        id,
        itemId: null,
        userProductId: null,
        label: null,
        title: null,
        thumbnailUrl: null,
        status: null,
        price: price === null ? null : { amount: price, currency: null },
        stock: readNumber(variation.available_quantity),
        sold: readNumber(variation.sold_quantity),
        sku: readAttributeValue(attributes, "SELLER_SKU"),
        attributes,
        permalink: null,
      },
    ];
  });
}

/** Traduce el resumen existente de familia a las filas lazy del listado. */
export function mapFamilySummaryVariants(
  dto: FamilyVariantsResponseDto,
): PublicationDetail["variants"] {
  return dto.variants.flatMap((variant) =>
    variant.items.map((item) => ({
      id: `${variant.userProductId}:${item.itemId}`,
      itemId: item.itemId,
      userProductId: variant.userProductId,
      label: null,
      title: item.title,
      thumbnailUrl: item.thumbnail,
      status: item.status,
      price:
        item.price === null
          ? null
          : { amount: item.price, currency: null },
      stock: item.stock,
      sold: item.sold,
      sku: readAttributeValue(item.attributes, "SELLER_SKU"),
      attributes: item.attributes.map((attribute) => ({
        id: attribute.id,
        value: attribute.value_name ?? attribute.values?.[0]?.name ?? null,
      })),
      permalink: null,
    })),
  );
}

function readAttributeValue(
  attributes: readonly Record<string, unknown>[],
  id: string,
): string | null {
  const attribute = attributes.find((item) => readString(item.id)?.trim().toUpperCase() === id);
  return readAttributeText(attribute);
}

function readAttributeText(attribute: Record<string, unknown> | undefined): string | null {
  if (!attribute) return null;
  for (const key of ["value_name", "valueName", "value", "name"]) {
    const value = readString(attribute[key]);
    if (value) return value.trim();
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRecordArray(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(isRecord);
}

function readString(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  return typeof value === "number" && Number.isSafeInteger(value)
    ? String(value)
    : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
