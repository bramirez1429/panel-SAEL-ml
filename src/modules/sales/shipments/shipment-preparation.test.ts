import { describe, expect, it } from "vitest";
import { allUnitsPrepared, preparationUnitKeys, preparedUnits, togglePreparedUnit } from "./shipment-preparation.model";

describe("preparación por unidad", () => {
  const order = { orderId: "123", completedAt: null, unitKeys: [...preparationUnitKeys({ key: "a", quantity: 2 }), "b:1"] };
  it("exige marcar todas las unidades, incluidas las repetidas", () => {
    let checked: string[] = [];
    for (const key of order.unitKeys.slice(0, -1)) checked = togglePreparedUnit(order, checked, key, true);
    expect(allUnitsPrepared(order, checked)).toBe(false);
    checked = togglePreparedUnit(order, checked, "b:1", true);
    expect(allUnitsPrepared(order, checked)).toBe(true);
    expect(allUnitsPrepared(order, togglePreparedUnit(order, checked, "a:1", false))).toBe(false);
  });
  it("no finaliza pedidos vacíos y conserva la finalización guardada", () => {
    expect(allUnitsPrepared({ ...order, unitKeys: [] }, [])).toBe(false);
    expect(preparedUnits({ ...order, completedAt: "2026-12-12" }, undefined, "snapshot")).toEqual(order.unitKeys);
  });
  it("respeta el progreso de la consulta actual", () => {
    expect(preparedUnits(order, { snapshot: "now", checked: ["a:1", "invalid"] }, "now")).toEqual(["a:1"]);
    expect(preparedUnits(order, { snapshot: "old", checked: ["a:1"] }, "now")).toEqual([]);
  });
});
