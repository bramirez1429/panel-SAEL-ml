"use server";

import { getApiConfig } from "@/shared/api/api-config";
import { ApiError } from "@/shared/api/api-error";
import { createAuthenticatedHttpClient } from "@/shared/api/authenticated-http-client.server";
import { HttpClient } from "@/shared/api/http-client.server";
import { TiendanubeProductsApiRepository } from "@/modules/tiendanube/infrastructure/tiendanube-products-api.repository.server";
import { parsePublicationSearch } from "@/shared/lib/publication-search";
import { searchWorkspacePublicationsAction, selectWorkspacePublicationAction } from "./publication-workspace.actions";

async function loadMl(term: string) {
  const parsed = parsePublicationSearch(term);
  if (!parsed || parsed.type === "TITLE") return null;
  if (parsed.type === "FAMILY") return selectWorkspacePublicationAction({ familyId: parsed.value });
  const result = await searchWorkspacePublicationsAction(parsed.value);
  if (result.status === "error" || !result.items.length) return null;
  const matches = result.items.filter(item => parsed.type === "MLA"
    ? item.itemId === parsed.value : item.userProductId === parsed.value || (!item.userProductId && result.searchType === "MLAU"));
  const first = matches[0];
  if (!first || matches.some(item => item.familyId !== first.familyId)) return null;
  if (first.familyId) return selectWorkspacePublicationAction({ familyId: first.familyId });
  return matches.length === 1 ? selectWorkspacePublicationAction({ itemId: first.itemId }) : null;
}

function client() {
  return createAuthenticatedHttpClient(new HttpClient(getApiConfig()));
}

async function loadTn(id: string) {
  const repository = new TiendanubeProductsApiRepository(client());
  const result = await repository.getProducts({ productId: id, page: 1, pageSize: 1, q: "" });
  return result.products.find(product => product.id === id);
}

export async function saveTnSkuAction(productId: string, variantId: string, expectedSku: string | null, sku: string) {
  if (![productId, variantId].every(id => typeof id === "string" && /^[1-9]\d*$/.test(id)) ||
      typeof sku !== "string" || !sku.trim()) {
    return { ok: false, message: "Falta el ID de variante o el SKU." } as const;
  }
  try {
    const response = await client().patch(
      "/tiendanube/products/" + productId + "/variants/" + variantId + "/sku",
      { expectedSku, sku: sku.trim() },
    );
    if (response && typeof response === "object" &&
        "productId" in response && response.productId === productId &&
        "variantId" in response && response.variantId === variantId &&
        "sku" in response && response.sku === sku.trim()) return { ok: true } as const;
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return { ok: false, message: "El SKU cambió en Tiendanube. Volvé a buscar." } as const;
    }
  }
  return { ok: false, message: "Tiendanube no confirmó el SKU de la variante " + variantId + ". Volvé a consultar." } as const;
}

export async function findSkuVariantsAction(term: string, productId: string) {
  if (!/^\d{1,20}$/.test(productId) || !/^(MLAU?)?\d{1,24}$/i.test(term)) {
    return { error: "Ingresá un Family ID, MLA o MLAU y el ID numérico de Tiendanube." } as const;
  }
  try {
    const [ml, product] = await Promise.all([loadMl(term), loadTn(productId)]);
    if (!ml || ml.status !== "success") return { error: "No se encontró una publicación o familia única en Mercado Libre." } as const;
    if (!product) return { error: "No se encontró ese ID de producto en Tiendanube." } as const;
    return { selection: ml.selection, product } as const;
  } catch {
    return { error: "No se pudieron consultar los dos canales. Revisá la conexión y volvé a buscar." } as const;
  }
}
