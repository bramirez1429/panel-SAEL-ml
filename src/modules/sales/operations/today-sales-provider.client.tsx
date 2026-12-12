"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { readTodaySalesSchema, todaySalesSchema, type TodaySales } from "./today-sales.model";
import { argentinaOrderDay } from "./sales-operations.model";

type ContextValue = { data: TodaySales | null; loading: boolean; error: string | null; refresh: () => Promise<void>; markRead: (ids: string[]) => Promise<boolean> };
const Context = createContext<ContextValue | null>(null);

/** Comparte una consulta de ventas de hoy entre dashboard y campanita. */
export function TodaySalesProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [data, setData] = useState<TodaySales | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const readIds = useRef(new Set<string>());
  const readDay = useRef("");
  const refresh = useCallback(async () => {
    if (!enabled || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    try {
      const response = await fetch("/api/sales/today", { cache: "no-store", signal: controller.signal });
      if (!response.ok || response.redirected) throw new Error("sales");
      const result = todaySalesSchema.parse(await response.json());
      if (controller.signal.aborted) return;
      if (readDay.current !== result.today) { readIds.current.clear(); readDay.current = result.today; }
      setData({ ...result, orders: result.orders.map(order => readIds.current.has(order.orderId) ? { ...order, unread: false } : order) });
      setError(null);
    } catch {
      if (!controller.signal.aborted) setError("No se pudieron actualizar las ventas de Mercado Libre.");
    } finally {
      if (active.current === controller) { active.current = null; setLoading(false); }
    }
  }, [enabled]);

  // Refresca solo con la pestaña visible; evita consultas superpuestas.
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const poll = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(poll, 30000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
      active.current?.abort(); active.current = null;
    };
  }, [enabled, refresh]);

  /** Guarda el lote visto y actualiza la campana solo tras confirmar el servidor. */
  const markRead = useCallback(async (ids: string[]) => {
    if (!ids.length) return true;
    try {
      const response = await fetch("/api/sales/today", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      if (!response.ok || response.redirected) return false;
      const result = readTodaySalesSchema.parse(await response.json());
      const seen = new Set(result.read);
      result.read.forEach(id => readIds.current.add(id));
      setData(current => current ? { ...current, orders: current.orders.map(order => seen.has(order.orderId) ? { ...order, unread: false } : order) } : null);
      return true;
    } catch { return false; }
  }, []);

  const current = data?.today === argentinaOrderDay(new Date().toISOString()) ? data : null;
  return <Context.Provider value={{ data: current, loading, error, refresh, markRead }}>{children}</Context.Provider>;
}

/** Acceso a la consulta compartida. */
export function useTodaySales() {
  const context = useContext(Context);
  if (!context) throw new Error("TodaySalesProvider is required");
  return context;
}
