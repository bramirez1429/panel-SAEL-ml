"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import local from "./shipments-daily.module.css";

type Day = "today" | "tomorrow" | "yesterday" | "upcoming";
type Props = {
  today: ReactNode; tomorrow: ReactNode; yesterday: ReactNode; upcoming: ReactNode;
  todayCount?: number; tomorrowCount?: number; yesterdayCount?: number; upcomingCount?: number;
  children?: ReactNode; skeleton: ReactNode; loading: boolean; onReload?: () => void;
};

/** Alterna vistas ya renderizadas y solicita datos nuevos solo al actualizar. */
export function ShipmentTabs({ today, tomorrow, yesterday, upcoming, todayCount, tomorrowCount, yesterdayCount, upcomingCount, children, skeleton, loading, onReload }: Props) {
  const [day, setDay] = useState<Day>("today");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const busy = loading || pending;
  const panels = { today, tomorrow, yesterday, upcoming };
  const tabs = [
    { day: "today", label: "Envíos de hoy", count: todayCount, arrow: "" },
    { day: "tomorrow", label: "Envíos de mañana", count: tomorrowCount, arrow: "m5 10h6m-3-3 3 3-3 3" },
    { day: "yesterday", label: "Envíos de ayer", count: yesterdayCount, arrow: "m11 10H5m3-3-3 3 3 3" },
    { day: "upcoming", label: "Próximos envíos", count: upcomingCount, arrow: "m5 10h6m-3-3 3 3-3 3" },
  ] as const;

  /** Conserva el endpoint cliente para la renovación de sesión cuando corresponda. */
  function refresh() {
    if (onReload) onReload();
    else startTransition(() => router.refresh());
  }

  return (
    <div className={local.content}>
      <div className={local.toolbar}>
        <div className={local.tabs} role="group" aria-label="Fecha de despacho">
          {tabs.map(tab => (
            <button key={tab.day} type="button" aria-pressed={day === tab.day} onClick={() => setDay(tab.day)}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d={"M4 10h16M8 3v4m8-4v4M4 5h16v15H4z" + tab.arrow} /></svg>
              {tab.label} <b>{tab.count ?? "—"}</b>
            </button>
          ))}
        </div>
        <button className={local.refresh} type="button" onClick={refresh} disabled={busy}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-3l2 3M4 15l2 3a8 8 0 0 0 13-3" /></svg>
          {busy ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      {children}
      <div aria-busy={busy}>{busy ? skeleton : panels[day]}</div>
    </div>
  );
}
