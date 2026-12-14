import { describe, expect, it } from "vitest";
import { countFlexToDispatch, dispatchDay, groupDispatchDays, groupUpcomingShipments, isLateShipment, nextDispatchDay, previousDispatchDay } from "./shipments-daily";
import { shippingStatus, type Shipment } from "./shipments.model";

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
  it("cuenta solo paquetes Flex de hoy pendientes de despacho, sin duplicar", () => {
    const flex = { ...shipment("1", "2026-12-12"), logistic: "self_service" };
    const prepared = { ...flex, key: "2", shipmentId: "2", orders: [{ orderId: "2", soldAt: "2026-12-12T10:00:00Z", shipmentId: "2", completedAt: "2026-12-12T12:00:00Z", cancelled: false, lines: [] }] };
    const today = groupDispatchDays([flex, flex, prepared,
      { ...flex, key: "3", shipmentId: "3", status: "cancelled" },
      { ...flex, key: "4", shipmentId: "4", stage: "TRANSIT", status: "shipped" },
      { ...flex, key: "5", shipmentId: "5", logistic: "drop_off" },
      { ...flex, key: "6", shipmentId: "6", deadline: "2026-12-13" },
      { ...flex, key: "7", shipmentId: "7", substatus: "picked_up" },
    ], "2026-12-12").today;
    expect(countFlexToDispatch(today)).toBe(2);
    expect(countFlexToDispatch([])).toBe(0);
  });
  it("conserva el despacho confirmado de hoy y no lo cuenta como pendiente ni atrasado", () => {
    const scanned = { ...shipment("1", "2026-12-12T12:00:00Z"), logistic: "self_service", substatus: "in_hub" };
    expect(shippingStatus(scanned)).toBe("En tránsito");
    expect(isLateShipment(scanned, "2026-12-12T15:00:00Z")).toBe(false);
    expect(countFlexToDispatch([scanned])).toBe(0);
    const sent = { ...scanned, stage: "TRANSIT" as const, status: "shipped", deadline: null, dispatchedAt: "2026-12-12T14:00:00Z" };
    expect(groupDispatchDays([sent], "2026-12-12").today).toEqual([sent]);
    expect(shippingStatus({ ...sent, status: "delivered" })).toBe("Entregado");
    expect(shippingStatus({ ...scanned, substatus: "printed" })).toBe("Etiqueta impresa");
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
