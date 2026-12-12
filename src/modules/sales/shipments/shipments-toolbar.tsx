import local from "./shipments-daily.module.css";

export type ShipmentDay = "today" | "tomorrow" | "yesterday" | "upcoming";
type Counts = Partial<Record<ShipmentDay, number>>;
const tabs = [
  { day: "today", label: "Envíos de hoy", arrow: "" },
  { day: "tomorrow", label: "Envíos de mañana", arrow: "m5 10h6m-3-3 3 3-3 3" },
  { day: "yesterday", label: "Envíos de ayer", arrow: "m11 10H5m3-3-3 3 3 3" },
  { day: "upcoming", label: "Próximos envíos", arrow: "m5 10h6m-3-3 3 3-3 3" },
] as const;

type Props = {
  day: ShipmentDay;
  counts?: Counts;
  busy: boolean;
  onSelect?: (day: ShipmentDay) => void;
  onRefresh?: () => void;
};

/** Comparte las cuatro solapas y la actualización entre SSR, carga y vista real. */
export function ShipmentToolbar({ day, counts, busy, onSelect, onRefresh }: Props) {
  return (
    <div className={local.toolbar}>
      <div className={local.tabs} role="group" aria-label="Fecha de despacho">
        {tabs.map(tab => (
          <button key={tab.day} type="button" disabled={!onSelect}
            aria-pressed={day === tab.day} onClick={onSelect ? () => onSelect(tab.day) : undefined}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d={"M4 10h16M8 3v4m8-4v4M4 5h16v15H4z" + tab.arrow} />
            </svg>
            {tab.label}
            {busy && counts?.[tab.day] === undefined
              ? <b className={local.skeletonCount} aria-label="Cargando cantidad" />
              : <b>{counts?.[tab.day] ?? "—"}</b>}
          </button>
        ))}
      </div>
      <button className={local.refresh} type="button" onClick={onRefresh} disabled={busy || !onRefresh}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-3l2 3M4 15l2 3a8 8 0 0 0 13-3" />
        </svg>
        {busy ? "Actualizando…" : "Actualizar"}
      </button>
    </div>
  );
}
