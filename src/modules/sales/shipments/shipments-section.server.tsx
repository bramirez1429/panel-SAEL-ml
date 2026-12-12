import "server-only";

import { unstable_rethrow } from "next/navigation";

import { getAccessToken } from "@/modules/auth/infrastructure/session/auth-session.server";
import { getApiConfig } from "@/shared/api/api-config";
import { HttpClient } from "@/shared/api/http-client.server";
import { isPanelAuthenticationFailure } from "@/shared/api/panel-authentication-error";

import { DailyShipments } from "./shipments-daily-view";
import { shipmentsSchema } from "./shipments.model";
import { ShipmentsWorkspace } from "./shipments-workspace.client";

/**
 * Consulta privada en SSR sin modificar cookies durante el render.
 * El endpoint existente conserva la renovación de sesión y la configuración preview.
 */
export async function ShipmentsSection() {
  if (process.env.VERCEL_ENV === "preview" && process.env.SALES_PREVIEW_BACKEND_URL) {
    return <ShipmentsWorkspace />;
  }

  const accessToken = await getAccessToken();
  if (!accessToken) return <ShipmentsWorkspace />;

  try {
    const response = await new HttpClient(getApiConfig()).get("/sales/shipments", {
      bearerToken: accessToken,
      timeoutMs: 55000,
    });
    return <DailyShipments data={shipmentsSchema.parse(response)} />;
  } catch (error: unknown) {
    unstable_rethrow(error);
    if (isPanelAuthenticationFailure(error)) return <ShipmentsWorkspace />;
    return <DailyShipments data={null} error="No se pudieron consultar los envíos. Reintentá la consulta." />;
  }
}
