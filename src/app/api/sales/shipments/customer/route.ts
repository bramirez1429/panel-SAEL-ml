import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { salesOperationsClient } from "@/modules/sales/operations/sales-operations.server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const orderId = new URL(request.url).searchParams.get("orderId");
  if (!orderId || !/^[1-9]\d{0,39}$/.test(orderId)) {
    return NextResponse.json({ message: "Pedido inválido" }, { status: 400, headers });
  }
  try {
    const query = new URLSearchParams({ orderId });
    const result = await salesOperationsClient().get("/sales/shipments/customer?" + query, { timeoutMs: 18000 });
    return NextResponse.json(result, { headers });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json({ message: "No se pudo recuperar el nombre" }, { status: 503, headers });
  }
}
