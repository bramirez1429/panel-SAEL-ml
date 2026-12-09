"use server";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { headers } from "next/headers";
import { getApiConfig } from "@/shared/api/api-config";
import { createAuthenticatedHttpClient } from "@/shared/api/authenticated-http-client.server";
import { HttpClient } from "@/shared/api/http-client.server";
import { orderInputSchema, orderSchema, type LiveOrder } from "@/modules/tiktok-live/live-orders.model";

import { flexPriceSchema, flexPricesSchema, type FlexPrice, type FlexPrices } from "@/modules/tiktok-live/flex-prices.model";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const path = "/tiktok-live/orders";
const previewOrigin = "https://panel-ml-git-tiktok-live-bramirez14s-projects.vercel.app";

function client() {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "tiktok-live") {
    return createAuthenticatedHttpClient(new HttpClient());
  }
  const previewFetch: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin !== previewOrigin) throw new Error("Origen de TikTok Live inválido.");
    const token = (await headers()).get("x-vercel-oidc-token");
    if (!token) throw new Error("Identidad de Vercel no disponible.");
    const outgoing = new Headers(init?.headers);
    outgoing.set("x-vercel-trusted-oidc-idp-token", token);
    return fetch(input, { ...init, headers: outgoing, redirect: "error" });
  };
  return createAuthenticatedHttpClient(new HttpClient({ ...getApiConfig(), baseUrl: previewOrigin }, previewFetch));
}

export async function loadLiveOrders(): Promise<Result<LiveOrder[]>> {
  try {
    return { ok: true, data: z.array(orderSchema).parse(await client().get(path)) };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message: "No se pudieron cargar los pedidos de TikTok Live." };
  }
}

export async function saveLiveOrder(input: unknown, id?: number, revision?: number): Promise<Result<LiveOrder>> {
  const result = orderInputSchema.safeParse(input);
  if (!result.success) return { ok: false, message: "Revisá el nombre, los montos y los datos ingresados." };
  if (id !== undefined && (!Number.isSafeInteger(id) || id < 1 ||
      typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0)) {
    return { ok: false, message: "Pedido inválido." };
  }
  try {
    const api = client();
    const response = id === undefined ? await api.post(path, result.data)
      : await api.patch(path + "/" + id, { ...result.data, revision });
    return { ok: true, data: orderSchema.parse(response) };
  } catch (error) {
    unstable_rethrow(error);
    if (typeof error === "object" && error !== null && "status" in error && error.status === 409) {
      return { ok: false, message: "Otro usuario modificó este pedido. Copiá tus cambios y recargá." };
    }
    return { ok: false, message: "No se pudo guardar. Revisá el pedido antes de reintentar." };
  }
}

const flexPath = "/tiktok-live/shipping-prices";

export async function loadFlexPrices(): Promise<Result<FlexPrices>> {
  try {
    return { ok: true, data: flexPricesSchema.parse(await client().get(flexPath)) };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message: "No se pudo cargar el tarifario Flex." };
  }
}

export async function saveFlexPrice(position: number, amount: number, revision: number): Promise<Result<FlexPrice>> {
  if (!Number.isSafeInteger(position) || position < 1 ||
      !Number.isFinite(amount) || amount < 0 || amount > 999999999 ||
      !Number.isSafeInteger(revision) || revision < 0 || revision > 2147483646) {
    return { ok: false, message: "Precio inválido." };
  }
  try {
    return { ok: true, data: flexPriceSchema.parse(await client().patch(flexPath + "/" + position, { amount, revision })) };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message: "No se pudo guardar el precio. Verificá tus permisos o recargá la tabla." };
  }
}
