import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { salesOperationsClient } from "@/modules/sales/operations/sales-operations.server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const headers = { "Cache-Control": "private, no-store" };

/** Reutiliza la sesión privada para recuperar fotos sin bloquear el listado. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const itemId = params.get("itemId");
  const variationId = params.get("variationId");
  if (!itemId || !/^MLA\d{1,20}$/.test(itemId) || (variationId !== null && !/^\d{1,25}$/.test(variationId))) {
    return NextResponse.json({ message: "Publicación inválida" }, { status: 400, headers });
  }
  const query = new URLSearchParams({ itemId });
  if (variationId) query.set("variationId", variationId);
  try {
    const result = await salesOperationsClient().get("/sales/shipments/image?" + query.toString(), { timeoutMs: 12000 });
    return NextResponse.json(result, { headers });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json({ message: "No se pudo recuperar la foto" }, { status: 503, headers });
  }
}
