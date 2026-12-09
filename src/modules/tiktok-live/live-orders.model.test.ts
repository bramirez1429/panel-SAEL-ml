import { describe, expect, it } from "vitest";
import { carrierFor, emptyOrder, formatCustomerName, labelProblem, modalityOptions, numberLabel, orderInputSchema, shippingPatch, total } from "./live-orders.model";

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

describe("TikTok Live label data", () => {
  it("formats recipient names and retains delivery details", () => {
    const order = orderInputSchema.parse({ ...emptyOrder, customer_name: "  teresa NORMANDIA ", neighborhood: "Caballito", reference: "Portería" });
    expect(order.customer_name).toBe("Teresa Normandia");
    expect(order.neighborhood).toBe("Caballito");
    expect(order.reference).toBe("Portería");
    expect(formatCustomerName("maría josé")).toBe("María José");
    expect(numberLabel(100)).toBe("00100");
    expect(numberLabel(101)).toBe("00101");
  });
});

describe("TikTok Live optional customer contact", () => {
  it("allows omitted or empty DNI and email", () => {
    const { customer_document: _document, customer_email: _email, ...input } = emptyOrder;
    const order = orderInputSchema.parse({ ...input, customer_name: "Clienta" });
    expect(order.customer_document).toBe("");
    expect(order.customer_email).toBe("");
  });
  it("preserves optional contact fields and validates nonempty email", () => {
    const input = { ...emptyOrder, customer_name: "Clienta", customer_document: "00123456", customer_email: "cliente@example.com" };
    expect(orderInputSchema.parse(input).customer_document).toBe("00123456");
    expect(orderInputSchema.parse(input).customer_email).toBe("cliente@example.com");
    expect(orderInputSchema.safeParse({ ...input, customer_email: "invalido" }).success).toBe(false);
  });
});
