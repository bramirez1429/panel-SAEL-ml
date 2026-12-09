import { describe, expect, it } from "vitest";
import { carrierFor, emptyOrder, labelProblem, modalityOptions, shippingPatch, total } from "./live-orders.model";

describe("TikTok Live shipping", () => {
  it("separates carriers and delivery options without changing persisted codes", () => {
    expect(carrierFor("CA_HOME").label).toBe("Correo Argentino");
    expect(modalityOptions("CA_HOME").map(item => item.value)).toEqual(["CA_BRANCH", "CA_HOME"]);
    expect(carrierFor("GBA2").label).toBe("Flex Buenos Aires");
    expect(modalityOptions("ANDREANI_HOME").map(item => item.value)).toEqual(["ANDREANI_BRANCH", "ANDREANI_HOME"]);
  });
  it("uses agreed rates and includes manually edited shipping in totals", () => {
    expect(shippingPatch("CA_HOME").shipping_amount).toBe(11000);
    expect(shippingPatch("ANDREANI_HOME").shipping_amount).toBe(12000);
    expect(total({ ...emptyOrder, subtotal: 10000, shipping_amount: 7000 })).toBe(17000);
  });
  it("explains missing label data without requiring optional contact fields", () => {
    const order = { ...emptyOrder, customer_name: "Clienta", ...shippingPatch("CABA") };
    expect(labelProblem(order)).not.toBeNull();
    expect(labelProblem({ ...order, address: "Calle 123" })).toBeNull();
    expect(labelProblem({ ...order, address: "Calle 123", payment_status: "CANCELLED" })).not.toBeNull();
  });
});
