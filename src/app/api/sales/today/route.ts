import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { salesOperationsClient } from "@/modules/sales/operations/sales-operations.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };

/** Consulta las ventas reales de Mercado Libre con la sesión del panel. */
export async function GET() {
  try {
    return NextResponse.json(await salesOperationsClient().get("/sales/today", { timeoutMs: 50000 }), { headers });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json({ message: "No se pudieron consultar las ventas de hoy." }, { status: 503, headers });
  }
}

/** Persiste las notificaciones vistas sin cambiar el estado de los pedidos. */
export async function POST(request: Request) {
  const input: unknown = await request.json().catch(() => null);
  if (typeof input !== "object" || input === null || !("ids" in input) || !Array.isArray(input.ids) ||
      input.ids.length > 1000 || input.ids.some(id => typeof id !== "string" || !/^[1-9]\d{0,39}$/.test(id))) {
    return NextResponse.json({ message: "Pedidos inválidos" }, { status: 400, headers });
  }
  try {
    return NextResponse.json(await salesOperationsClient().post("/sales/today/read", input, { timeoutMs: 50000 }), { headers });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json({ message: "No se pudieron guardar los avisos." }, { status: 503, headers });
  }
}
