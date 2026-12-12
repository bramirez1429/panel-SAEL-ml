import fixture from "./shipments-demo.json";
import type { Shipment } from "./shipments.model";

/** Datos temporales solo de frontend. Desactivar enabled en el JSON para quitarlos. */
export function demoShipments(today: string): Shipment[] {
  if (!fixture.enabled) return [];
  return fixture.shipments.map(sample => ({
    key: sample.id, shipmentId: sample.id, stage: "TODAY", status: "ready_to_ship",
    substatus: null, logistic: sample.logistic, deadline: today + "T" + sample.time + ":00-03:00",
    slaStatus: null, issue: null,
    orders: sample.orders.map(order => ({
      orderId: order.id, soldAt: today + "T08:00:00-03:00", shipmentId: sample.id,
      completedAt: order.prepared ? today + "T09:00:00-03:00" : null, cancelled: false,
      lines: [{
        key: order.id + "-line", itemId: null, variationId: null, title: order.product,
        sku: "DEMO", color: order.color, size: order.size, quantity: order.quantity,
        unitPrice: null, currency: null, imageUrl: "/shipments-demo.svg",
      }],
    })),
  }));
}
