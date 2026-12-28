"use client";

import { Fragment, createContext, useContext, useRef, useState, type ReactNode } from "react";
import { allUnitsPrepared, preparedUnits, togglePreparedUnit, type PreparationOrder, type PreparationOverride } from "./shipment-preparation.model";
import styles from "../operations/sales-operations.module.css";
import local from "./shipments-daily.module.css";

type ContextValue = {
  checked: (order: PreparationOrder) => string[];
  saving: (id: string) => boolean;
  failed: (id: string) => boolean;
  toggle: (order: PreparationOrder, unit: string, value: boolean) => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);

/** Mantiene los checks parciales en el frontend; el backend guarda pedidos completos. */
export function ShipmentPreparationProvider({ children, snapshot }: { children: ReactNode; snapshot: string }) {
  const [overrides, setOverrides] = useState<Record<string, PreparationOverride>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const latest = useRef<Record<string, PreparationOverride>>({});
  const locks = useRef(new Set<string>());

  /** Persiste únicamente la transición del pedido completo. */
  async function toggle(order: PreparationOrder, unit: string, value: boolean) {
    if (locks.current.has(order.orderId) || !order.unitKeys.includes(unit)) return;
    if (!/^[1-9]\d{0,39}$/.test(order.orderId)) return;
    const before = preparedUnits(order, latest.current[order.orderId], snapshot);
    const after = togglePreparedUnit(order, before, unit, value);
    const wasComplete = allUnitsPrepared(order, before);
    const isComplete = allUnitsPrepared(order, after);
    const saveLocal = () => {
      const next = { ...latest.current, [order.orderId]: { snapshot, checked: after } };
      latest.current = next;
      setOverrides(next);
    };
    setErrors(previous => ({ ...previous, [order.orderId]: false }));
    if (wasComplete === isComplete) { saveLocal(); return; }
    locks.current.add(order.orderId);
    setBusy(previous => ({ ...previous, [order.orderId]: true }));
    try {
      const response = await fetch("/api/sales/shipments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.orderId, completed: isComplete }),
      });
      if (!response.ok || response.redirected || (await response.json()).ok !== true) throw new Error("save");
      saveLocal();
    } catch {
      setErrors(previous => ({ ...previous, [order.orderId]: true }));
    } finally {
      locks.current.delete(order.orderId);
      setBusy(previous => ({ ...previous, [order.orderId]: false }));
    }
  }

  return <Context.Provider value={{
    checked: order => preparedUnits(order, overrides[order.orderId], snapshot),
    saving: id => Boolean(busy[id]),
    failed: id => Boolean(errors[id]),
    toggle,
  }}>{children}</Context.Provider>;
}

/** Lee el progreso compartido de cada unidad física. */
function usePreparation() {
  const context = useContext(Context);
  if (!context) throw new Error("ShipmentPreparationProvider is required");
  return context;
}

function isPrepared(orders: PreparationOrder[], checked: ContextValue["checked"]) {
  return orders.length > 0 && orders.every(order => allUnitsPrepared(order, checked(order)));
}

type TodayEntry = { key: string; orders: PreparationOrder[]; closed: boolean; card: ReactNode };

export function TodayPreparationTabs({ entries }: { entries: TodayEntry[] }) {
  const { checked } = usePreparation();
  const [showFinished, setShowFinished] = useState(false);
  const preparing: ReactNode[] = [];
  const finished: ReactNode[] = [];
  for (const entry of entries) {
    const complete = entry.closed || isPrepared(entry.orders, checked);
    const group = complete ? finished : preparing;
    group.push(<Fragment key={entry.key}>{entry.card}</Fragment>);
  }
  const visible = showFinished ? finished : preparing;
  return <div className={local.content}>
    <div className={local.tabs} role="group" aria-label="Preparación de envíos de hoy">
      <button type="button" aria-pressed={!showFinished} onClick={() => setShowFinished(false)}>
        En preparación <b>{preparing.length}</b>
      </button>
      <button type="button" aria-pressed={showFinished} onClick={() => setShowFinished(true)}>
        Finalizados <b>{finished.length}</b>
      </button>
    </div>
    {visible.length ? <div className={styles.orderList}>{visible}</div> :
      <div className={local.empty} role="status">
        <strong>{showFinished ? "No hay envíos finalizados" : "No hay envíos en preparación"}</strong>
      </div>}
  </div>;
}

/** El envío solo se finaliza al completar todas las prendas de todos sus pedidos. */
export function ShipmentPreparationStatus({ orders }: { orders: PreparationOrder[] }) {
  const { checked } = usePreparation();
  const total = orders.reduce((sum, order) => sum + order.unitKeys.length, 0);
  if (!total) return null;
  const count = orders.reduce((sum, order) => sum + checked(order).length, 0);
  const finished = isPrepared(orders, checked);
  return <div className={local.preparationSummary}>
    <span className={local.preparationState} data-state={finished ? "finished" : "preparing"}>
      <span aria-hidden="true" />
      {finished ? "Finalizado" : "En preparación"}
    </span>
    <small>{count} de {total} productos finalizados</small>
  </div>;
}

/** Una casilla por unidad, también cuando una variante tiene cantidad mayor a uno. */
export function ShipmentPreparationCheck({ order, units, disabled }: { order: PreparationOrder; units: string[]; disabled: boolean }) {
  const { checked, saving, failed, toggle } = usePreparation();
  const selected = checked(order);
  const busy = saving(order.orderId);
  return <div className={local.preparationControl}>
    {units.map((unit, index) => <label key={unit} className={local.preparationCheck} data-checked={selected.includes(unit)}>
      <input type="checkbox" checked={selected.includes(unit)} disabled={disabled || busy}
        onChange={event => void toggle(order, unit, event.target.checked)} />
      <span>Producto finalizado{units.length > 1 ? " · Unidad " + (index + 1) : ""}</span>
    </label>)}
    {busy ? <small role="status">Guardando…</small> : null}
    {failed(order.orderId) ? <small role="alert" className={local.preparationError}>No se guardó el cambio. Reintentá.</small> : null}
  </div>;
}
