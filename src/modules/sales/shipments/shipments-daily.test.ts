import { describe, expect, it } from "vitest";
import { dispatchDay, groupDispatchDays, nextDispatchDay } from "./shipments-daily";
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
    const future = shipment("5", "2026-12-14T15:00:00Z", "UPCOMING");
    const missing = shipment("6", null);
    expect(groupDispatchDays([finished, tomorrow, old, future, missing, today], "2026-12-12"))
      .toEqual({ today: [today, finished], tomorrow: [tomorrow], missing: 1 });
  });
});
