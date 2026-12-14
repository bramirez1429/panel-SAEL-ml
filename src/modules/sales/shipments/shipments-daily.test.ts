import { describe, expect, it } from "vitest";
import { dispatchDay, groupDispatchDays, groupUpcomingShipments, isLateShipment, nextDispatchDay, previousDispatchDay } from "./shipments-daily";
import type { Shipment } from "./shipments.model";

/** Genera un envío mínimo para comprobar la clasificación de plazos. */
function shipment(key: string, deadline: string | null, stage: Shipment["stage"] = "TODAY"): Shipment {
  return { key, shipmentId: key, deadline, stage, status: "ready_to_ship", substatus: null,
    logistic: null, slaStatus: null, issue: null, orders: [] };
}

describe("dispatch days", () => {
  it("respeta sábados y domingos sin mover los despachos al lunes", () => {
    expect(nextDispatchDay("2026-12-12")).toBe("2026-12-13");
    expect(nextDispatchDay("2026-12-31")).toBe("2027-01-01");
    expect(previousDispatchDay("2026-12-12")).toBe("2026-12-11");
    expect(previousDispatchDay("2027-01-01")).toBe("2026-12-31");
  });
  it("convierte los plazos a hora argentina y acepta fechas sin hora", () => {
    expect(dispatchDay("2026-12-13T02:59:59Z")).toBe("2026-12-12");
    expect(dispatchDay("2026-12-13T03:00:00Z")).toBe("2026-12-13");
    expect(dispatchDay("2026-12-13")).toBe("2026-12-13");
    expect(dispatchDay("invalid")).toBeNull();
  });
  it("incluye todos los estados del día y separa el resto y los plazos desconocidos", () => {
    const today = shipment("1", "2026-12-12T20:00:00Z");
    const finished = shipment("2", "2026-12-12T22:00:00Z", "FINISHED");
    const tomorrow = shipment("3", "2026-12-13T15:00:00Z", "UPCOMING");
    const old = shipment("4", "2026-12-11T15:00:00Z", "OVERDUE");
    const dispatched = shipment("7", "2026-12-11T18:00:00Z", "FINISHED");
    const older = shipment("8", "2026-12-10T15:00:00Z", "OVERDUE");
    const future = shipment("5", "2026-12-14T15:00:00Z", "UPCOMING");
    const missing = shipment("6", null);
    expect(groupDispatchDays([finished, tomorrow, old, future, missing, today, dispatched, older], "2026-12-12"))
      .toEqual({ today: [today, finished], tomorrow: [tomorrow], yesterday: [old, dispatched], upcoming: [future], missing: [missing] });
  });
  it("muestra primero la compra más reciente dentro de cada día de despacho", () => {
    const older = shipment("1", "2026-12-12T15:00:00Z");
    const newer = shipment("2", "2026-12-12T20:00:00Z");
    older.orders = [{ orderId: "1", soldAt: "2026-12-10T12:00:00Z", shipmentId: "1", completedAt: null, cancelled: false, lines: [] }];
    newer.orders = [{ orderId: "2", shipmentId: "2", soldAt: "2026-12-11T18:00:00Z", completedAt: null, cancelled: false, lines: [] }];
    expect(groupDispatchDays([older, newer], "2026-12-12").today).toEqual([newer, older]);
    expect(groupUpcomingShipments([older, newer])[0]?.[1]).toEqual([newer, older]);
  });
  it("agrupa fechas futuras y marca solo envíos pendientes vencidos", () => {
    const late = shipment("1", "2026-12-11T20:00:00Z", "OVERDUE");
    expect(isLateShipment(late, "2026-12-12T15:00:00Z")).toBe(true);
    expect(isLateShipment({ ...late, stage: "TRANSIT", status: "shipped" }, "2026-12-12T15:00:00Z")).toBe(false);
    expect(isLateShipment({ ...late, stage: "FINISHED", status: "cancelled" }, "2026-12-12T15:00:00Z")).toBe(false);
    const a = shipment("2", "2026-12-14T20:00:00Z"), b = shipment("3", "2026-12-15T20:00:00Z");
    expect(groupUpcomingShipments([b, a])).toEqual([["2026-12-14", [a]], ["2026-12-15", [b]]]);
  });
});
