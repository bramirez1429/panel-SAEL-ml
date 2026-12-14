import { argentinaOrderDay } from "../operations/sales-operations.model";
import { isShipmentInTransit, preparationStatus, type Shipment } from "./shipments.model";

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

/** Ordena por la compra más reciente del paquete; usa el plazo solo si empatan o falta la venta. */
function newestSaleFirst(a: Shipment, b: Shipment): number {
  const latest = (shipment: Shipment) => shipment.orders.reduce((max, order) => Math.max(max, Date.parse(order.soldAt) || 0), 0);
  return latest(b) - latest(a) || (Date.parse(a.deadline ?? "") || 0) - (Date.parse(b.deadline ?? "") || 0);
}

/** Agrupa todos los envíos por plazo de despacho, sin filtrar por estado o venta. */
export function groupDispatchDays(shipments: readonly Shipment[], today: string) {
  const tomorrow = nextDispatchDay(today);
  const yesterday = previousDispatchDay(today);
  const sorted = [...shipments].sort(newestSaleFirst);
  const result = { today: [] as Shipment[], tomorrow: [] as Shipment[], yesterday: [] as Shipment[], upcoming: [] as Shipment[], missing: [] as Shipment[] };
  for (const shipment of sorted) {
    const plannedDay = dispatchDay(shipment.deadline);
    const actualDay = dispatchDay(shipment.dispatchedAt ?? null);
    // Conserva los despachos de hoy aunque el SLA haya desaparecido o fuera de otro día.
    const day = preparationStatus(shipment) !== "CANCELLED" && actualDay === today ? today : plannedDay ?? actualDay;
    if (day === today) result.today.push(shipment);
    else if (day === tomorrow) result.tomorrow.push(shipment);
    else if (day === yesterday) result.yesterday.push(shipment);
    else if (day && day > tomorrow) result.upcoming.push(shipment);
    else if (!day && shipment.logistic !== "fulfillment" && preparationStatus(shipment) !== "CANCELLED") result.missing.push(shipment);
  }
  return result;
}

/** Agrupa los próximos despachos por fecha para dibujar separadores cronológicos. */
export function groupUpcomingShipments(shipments: readonly Shipment[]) {
  const groups = new Map<string, Shipment[]>();
  for (const shipment of shipments) {
    const day = dispatchDay(shipment.deadline) ?? dispatchDay(shipment.dispatchedAt ?? null);
    if (!day) continue;
    const group = groups.get(day) ?? [];
    group.push(shipment);
    groups.set(day, group);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, group]): [string, Shipment[]] => [day, group.sort(newestSaleFirst)]);
}

/** Marca solo despachos pendientes cuyo plazo ya venció, nunca enviados o cancelados. */
export function isLateShipment(shipment: Shipment, now: string): boolean {
  if (preparationStatus(shipment) === "CANCELLED" || isShipmentInTransit(shipment) || ["FINISHED", "MANAGED"].includes(shipment.stage)) return false;
  if (!["pending", "handling", "ready_to_ship"].includes(shipment.status ?? "")) return false;
  const deadline = shipment.deadline;
  if (!deadline || !dispatchDay(deadline)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return deadline < argentinaOrderDay(now);
  return Date.parse(deadline) < Date.parse(now);
}

/** Cuenta paquetes Flex aún pendientes de despacho, no pedidos ni productos. */
export function countFlexToDispatch(shipments: readonly Shipment[]): number {
  const ids = new Set<string>();
  for (const shipment of shipments) {
    if (shipment.logistic !== "self_service" || !shipment.shipmentId || preparationStatus(shipment) === "CANCELLED" ||
      isShipmentInTransit(shipment) || ["FINISHED", "MANAGED"].includes(shipment.stage) ||
      !["pending", "handling", "ready_to_ship"].includes(shipment.status ?? "")) continue;
    ids.add(shipment.shipmentId);
  }
  return ids.size;
}
