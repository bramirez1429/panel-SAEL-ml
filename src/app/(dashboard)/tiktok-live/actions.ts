"use server";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { createAuthenticatedHttpClient } from "@/shared/api/authenticated-http-client.server";
import { HttpClient } from "@/shared/api/http-client.server";
import { orderInputSchema, orderSchema, type LiveOrder } from "@/modules/tiktok-live/live-orders.model";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const path = "/tiktok-live/orders";
const client = () => createAuthenticatedHttpClient(new HttpClient());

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
