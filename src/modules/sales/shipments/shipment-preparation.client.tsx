"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import local from "./shipments-daily.module.css";

type Order = { orderId: string; completedAt: string | null };
type Override = { snapshot: string; completed: boolean };
type ContextValue = {
  completed: (order: Order) => boolean;
  saving: (id: string) => boolean;
  failed: (id: string) => boolean;
  toggle: (order: Order, value: boolean) => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);

/** Conserva los cambios confirmados entre solapas hasta la próxima consulta SSR. */
export function ShipmentPreparationProvider({ children, snapshot, demo = false }: { children: ReactNode; snapshot: string; demo?: boolean }) {
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  /** Guarda la preparación interna con el endpoint existente, sin modificar Mercado Libre. */
  async function toggle(order: Order, value: boolean) {
    if (demo) {
      // Las pruebas solo cambian estado local: jamás llaman al backend.
      if (order.orderId.startsWith("DEMO-")) setOverrides(previous => ({ ...previous, [order.orderId]: { snapshot, completed: value } }));
      return;
    }
    if (!/^[1-9]\d{0,39}$/.test(order.orderId) || busy[order.orderId]) return;
    setBusy(previous => ({ ...previous, [order.orderId]: true }));
    setErrors(previous => ({ ...previous, [order.orderId]: false }));
    try {
      const response = await fetch("/api/sales/shipments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.orderId, completed: value }),
      });
      if (!response.ok || response.redirected || (await response.json()).ok !== true) throw new Error("save");
      setOverrides(previous => ({ ...previous, [order.orderId]: { snapshot, completed: value } }));
    } catch {
      setErrors(previous => ({ ...previous, [order.orderId]: true }));
    } finally {
      setBusy(previous => ({ ...previous, [order.orderId]: false }));
    }
  }

  return <Context.Provider value={{
    completed: order => {
      const override = overrides[order.orderId];
      return override && override.snapshot === snapshot ? override.completed : Boolean(order.completedAt);
    },
    saving: id => Boolean(busy[id]),
    failed: id => Boolean(errors[id]),
    toggle,
  }}>{children}</Context.Provider>;
}

/** Lee el estado compartido sin volver a consultar toda la lista. */
function usePreparation() {
  const context = useContext(Context);
  if (!context) throw new Error("ShipmentPreparationProvider is required");
  return context;
}

/** Resume el progreso del envío, independiente de su estado logístico oficial. */
export function ShipmentPreparationStatus({ orders }: { orders: Order[] }) {
  const { completed } = usePreparation();
  if (!orders.length) return null;
  const count = orders.filter(completed).length;
  const status = count === 0 ? "pending" : count === orders.length ? "finished" : "preparing";
  return <div className={local.preparationSummary}>
    <span className={local.preparationState} data-state={status}>
      <span aria-hidden="true" />
      {status === "pending" ? "Pendiente" : status === "preparing" ? "En preparación" : "Finalizado"}
    </span>
    <small>{count} de {orders.length} pedidos preparados</small>
  </div>;
}

/** Check táctil por pedido; para varias prendas confirma el conjunto completo. */
export function ShipmentPreparationCheck({ order, lines, disabled }: { order: Order; lines: number; disabled: boolean }) {
  const { completed, saving, failed, toggle } = usePreparation();
  const busy = saving(order.orderId);
  const checked = completed(order);
  return <div className={local.preparationControl}>
    <label className={local.preparationCheck} data-checked={checked}>
      <input type="checkbox" checked={checked} disabled={disabled || busy}
        onChange={event => void toggle(order, event.target.checked)} />
      <span>{busy ? "Guardando…" : checked ? "Preparación confirmada" : lines === 1 ? "Marcar producto preparado" : "Marcar todo el pedido preparado"}</span>
    </label>
    {lines > 1 ? <small>Este check incluye todas las prendas del pedido.</small> : null}
    {failed(order.orderId) ? <small role="alert" className={local.preparationError}>No se guardó el cambio. Reintentá.</small> : null}
  </div>;
}
