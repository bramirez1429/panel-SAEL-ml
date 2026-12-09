import { z } from "zod";

export const shippingOptions = [
  { value: "PENDING", label: "Pendiente", amount: 0 },
  { value: "CABA", label: "CABA – Motomensajería", amount: 5500 },
  { value: "GBA1", label: "GBA – Primer cordón", amount: 7500 },
  { value: "GBA2", label: "GBA – Segundo cordón", amount: 9500 },
  { value: "CA_BRANCH", label: "Correo Argentino – Sucursal", amount: 8500 },
  { value: "CA_HOME", label: "Correo Argentino – Domicilio", amount: 11000 },
  { value: "ANDREANI_BRANCH", label: "Andreani – Sucursal", amount: 9000 },
  { value: "ANDREANI_HOME", label: "Andreani – Domicilio", amount: 12000 },
  { value: "PICKUP", label: "Retiro sin cargo", amount: 0 },
] as const;

const money = z.number().min(0).max(999999999);
export const orderInputSchema = z.object({
  customer_name: z.string().trim().min(1).max(150),
  phone: z.string().max(40),
  purchase_type: z.enum(["PRENDA", "PACK", "MIXTO"]),
  detail: z.string().max(2000),
  subtotal: money,
  shipping_method: z.enum(["PENDING", "CABA", "GBA1", "GBA2", "CA_BRANCH", "CA_HOME", "ANDREANI_BRANCH", "ANDREANI_HOME", "PICKUP"]),
  shipping_amount: money,
  address: z.string().max(300),
  locality: z.string().max(120),
  province: z.string().max(120),
  postal_code: z.string().max(20),
  payment_status: z.enum(["PENDING", "PAID", "CANCELLED"]),
});
export const orderSchema = orderInputSchema.extend({
  id: z.number().int().positive(),
  revision: z.number().int().nonnegative(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type OrderInput = z.infer<typeof orderInputSchema>;
export type LiveOrder = z.infer<typeof orderSchema>;
export const emptyOrder: OrderInput = {
  customer_name: "", phone: "", purchase_type: "PRENDA", detail: "", subtotal: 0,
  shipping_method: "PENDING", shipping_amount: 0, address: "", locality: "",
  province: "", postal_code: "", payment_status: "PENDING",
};
export const total = (order: OrderInput) => Math.round((order.subtotal + order.shipping_amount) * 100) / 100;
export const currency = (value: number) => value.toLocaleString("es-AR", { style: "currency", currency: "ARS" });
export const numberLabel = (id: number) => String(id).padStart(5, "0");
export function canDownload(order: OrderInput) {
  return order.payment_status !== "CANCELLED" && Boolean(
    order.customer_name.trim() && order.phone.trim() && order.shipping_method !== "PENDING" &&
    (order.shipping_method === "PICKUP" || [order.address, order.locality, order.province, order.postal_code].every(value => value.trim()))
  );
}
