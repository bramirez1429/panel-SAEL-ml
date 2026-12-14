"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import local from "./shipments-daily.module.css";
import { ShipmentToolbar, type ShipmentDay } from "./shipments-toolbar";
import { ShipmentHeader, ShipmentListFrame } from "./shipments-skeleton";
type Props = {
  today: ReactNode; tomorrow: ReactNode; yesterday: ReactNode; upcoming: ReactNode;
  flexCount?: number; flexPartial?: boolean;
  todayCount?: number; tomorrowCount?: number; yesterdayCount?: number; upcomingCount?: number;
  children?: ReactNode; skeleton: ReactNode; loading: boolean; onReload?: () => void;
};

/** Alterna vistas ya renderizadas y solicita datos nuevos solo al actualizar. */
export function ShipmentTabs({ today, tomorrow, yesterday, upcoming, flexCount, flexPartial, todayCount, tomorrowCount, yesterdayCount, upcomingCount, children, skeleton, loading, onReload }: Props) {
  const [day, setDay] = useState<ShipmentDay>("today");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const busy = loading || pending;
  const panels = { today, tomorrow, yesterday, upcoming };
  const counts = { today: todayCount, tomorrow: tomorrowCount, yesterday: yesterdayCount, upcoming: upcomingCount };

  /** Conserva el endpoint cliente para la renovación de sesión cuando corresponda. */
  function refresh() {
    if (onReload) onReload();
    else startTransition(() => router.refresh());
  }

  return (
    <div className={local.content}>
      <ShipmentHeader flexCount={flexCount} flexPartial={flexPartial} busy={busy}><ShipmentToolbar day={day} counts={counts} busy={busy} onSelect={setDay} onRefresh={refresh} /></ShipmentHeader>
      {children}
      <ShipmentListFrame busy={busy} count={counts[day]}>{busy ? skeleton : panels[day]}</ShipmentListFrame>
    </div>
  );
}
