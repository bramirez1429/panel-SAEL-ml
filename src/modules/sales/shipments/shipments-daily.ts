import { argentinaOrderDay } from "../operations/sales-operations.model";
import type { Shipment } from "./shipments.model";

/** Desplaza una fecha de calendario sin alterar fines de semana ni feriados. */
function shiftDispatchDay(today: string, offset: number): string {
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

/** Devuelve el día siguiente del calendario argentino. */
export function nextDispatchDay(today: string): string {
  return shiftDispatchDay(today, 1);
}

/** Devuelve el día anterior del calendario argentino. */
export function previousDispatchDay(today: string): string {
  return shiftDispatchDay(today, -1);
}

/** Convierte un plazo válido en fecha local; una fecha sin hora ya es calendario. */
export function dispatchDay(deadline: string | null): string | null {
  if (!deadline || !Number.isFinite(Date.parse(deadline))) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return deadline;
  return argentinaOrderDay(deadline);
}

/** Agrupa todos los envíos por plazo de despacho, sin filtrar por estado o venta. */
export function groupDispatchDays(shipments: readonly Shipment[], today: string) {
  const tomorrow = nextDispatchDay(today);
  const yesterday = previousDispatchDay(today);
  const sorted = [...shipments].sort((a, b) =>
    (Date.parse(a.deadline ?? "") || 0) - (Date.parse(b.deadline ?? "") || 0)
  );
  const result = { today: [] as Shipment[], tomorrow: [] as Shipment[], yesterday: [] as Shipment[], missing: 0 };
  for (const shipment of sorted) {
    const day = dispatchDay(shipment.deadline);
    if (day === today) result.today.push(shipment);
    else if (day === tomorrow) result.tomorrow.push(shipment);
    else if (day === yesterday) result.yesterday.push(shipment);
    else if (!day) result.missing++;
  }
  return result;
}
