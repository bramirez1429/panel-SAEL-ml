"use server";

import { createGetTiendanubeProductsQuery } from "@/modules/tiendanube/tiendanube.composition.server";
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

async function loadTn(id: string) {
  const query = createGetTiendanubeProductsQuery();
  const direct = await query.execute({ q: id, page: 1, pageSize: 50 });
  const exact = direct.products.find(product => product.id === id);
  if (exact) return exact;
  // Algunos catálogos filtran q solamente por título o SKU.
  for (let page = 1; ; page++) {
    const result = await query.execute({ q: "", page, pageSize: 50 });
    const match = result.products.find(product => product.id === id);
    if (match || !result.hasMore || result.page !== page || !result.products.length) return match;
  }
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
