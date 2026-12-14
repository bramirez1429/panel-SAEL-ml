"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DailyShipments } from "./shipments-daily-view";
import { shipmentsSchema, type ShipmentsData } from "./shipments.model";

/** Respaldo cliente para la renovación de sesión y el backend de preview existentes. */
export function ShipmentsWorkspace() {
  const [data, setData] = useState<ShipmentsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const router = useRouter();

  /** Consulta el endpoint actual sin cambiar su contrato ni persistir datos. */
  const refresh = useCallback(async (silent = false) => {
    if (silent && active.current) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    if (!silent) setLoading(true);
    setError(undefined);
    try {
      const response = await fetch("/api/sales/shipments", { cache: "no-store", signal: controller.signal });
      if (response.redirected && new URL(response.url).pathname === "/login") {
        router.replace("/login");
        return;
      }
      if (!response.ok || response.redirected) throw new Error("Consulta no disponible");
      const parsed = shipmentsSchema.parse(await response.json());
      if (!controller.signal.aborted) setData(parsed);
    } catch {
      if (!controller.signal.aborted) setError("No se pudieron consultar los envíos. Reintentá la consulta.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }, [router]);

  // Cancela la consulta cuando se abandona la sección.
  useEffect(() => {
    void refresh();
    return () => active.current?.abort();
  }, [refresh]);

  return <DailyShipments data={data} error={error} loading={loading} reload={silent => void refresh(silent)} />;
}
