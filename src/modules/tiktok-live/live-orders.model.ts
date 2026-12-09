import { z } from "zod";

export const shippingOptions = [
  { value: "PENDING", label: "Pendiente", amount: 0 },
  { value: "CABA", label: "Flex CABA", amount: 5500 },
  { value: "GBA1", label: "Flex Buenos Aires – Primer cordón", amount: 7500 },
  { value: "GBA2", label: "Flex Buenos Aires – Segundo cordón", amount: 9500 },
  { value: "CA_BRANCH", label: "Correo Argentino – Sucursal", amount: 8500 },
  { value: "CA_HOME", label: "Correo Argentino – Domicilio", amount: 11000 },
  { value: "ANDREANI_BRANCH", label: "Andreani – Sucursal", amount: 9000 },
  { value: "ANDREANI_HOME", label: "Andreani – Domicilio", amount: 12000 },
  { value: "PICKUP", label: "Retiro sin cargo", amount: 0 },
] as const;

export function formatCustomerName(value: string): string {
  return value.trim().toLocaleLowerCase("es-AR").replace(/(^|[\s'-])\p{L}/gu, match => match.toLocaleUpperCase("es-AR"));
}

const money = z.number().min(0).max(999999999);
export const orderInputSchema = z.object({
  customer_name: z.string().trim().min(1).max(150).transform(formatCustomerName),
  phone: z.string().max(40),
  customer_document: z.string().trim().max(40).default(""),
  customer_email: z.string().trim().max(254).refine(value => value === "" || z.email().safeParse(value).success, "Ingresá un email válido.").default(""),
  purchase_type: z.enum(["PRENDA", "PACK", "MIXTO"]),
  detail: z.string().max(2000),
  subtotal: money,
  shipping_method: z.enum(["PENDING", "CABA", "GBA1", "GBA2", "CA_BRANCH", "CA_HOME", "ANDREANI_BRANCH", "ANDREANI_HOME", "PICKUP"]),
  shipping_amount: money,
  address: z.string().max(300),
  neighborhood: z.string().max(120).default(""),
  reference: z.string().max(300).default(""),
  locality: z.string().max(120),
  province: z.string().max(120),
  postal_code: z.string().max(20),
  payment_status: z.enum(["PENDING", "PAID", "CANCELLED"]),
  shipping_status: z.enum(["PENDING", "CANCELLED", "DELIVERED"]).default("PENDING"),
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
  customer_name: "", phone: "", customer_document: "", customer_email: "", purchase_type: "PRENDA", detail: "", subtotal: 0,
  shipping_method: "PENDING", shipping_amount: 0, address: "", neighborhood: "", reference: "", locality: "",
  province: "", postal_code: "", payment_status: "PENDING", shipping_status: "PENDING",
};
export const total = (order: OrderInput) => Math.round((order.subtotal + order.shipping_amount) * 100) / 100;
export const currency = (value: number) => value.toLocaleString("es-AR", { style: "currency", currency: "ARS" });
export const numberLabel = (id: number) => String(id).padStart(5, "0");
export type ShippingMethod = OrderInput["shipping_method"];
export const carriers = [
  { value: "PENDING", label: "Sin seleccionar", methods: ["PENDING"] },
  { value: "FLEX_CABA", label: "Flex CABA", methods: ["CABA"] },
  { value: "FLEX_GBA", label: "Flex Buenos Aires", methods: ["GBA1", "GBA2"] },
  { value: "CA", label: "Correo Argentino", methods: ["CA_BRANCH", "CA_HOME"] },
  { value: "ANDREANI", label: "Andreani", methods: ["ANDREANI_BRANCH", "ANDREANI_HOME"] },
  { value: "PICKUP", label: "Retiro", methods: ["PICKUP"] },
] as const satisfies readonly { value: string; label: string; methods: readonly ShippingMethod[] }[];
export function carrierFor(method: ShippingMethod) {
  return carriers.find(carrier => carrier.methods.some(value => value === method)) ?? carriers[0];
}
const modalityLabels: Record<ShippingMethod, string> = {
  PENDING: "Pendiente", CABA: "A domicilio", GBA1: "Primer cordón", GBA2: "Segundo cordón",
  CA_BRANCH: "Sucursal", CA_HOME: "Domicilio", ANDREANI_BRANCH: "Sucursal",
  ANDREANI_HOME: "Domicilio", PICKUP: "Retiro sin cargo",
};
export function modalityOptions(method: ShippingMethod) {
  return carrierFor(method).methods.map(value => ({ value, label: modalityLabels[value] }));
}
export function shippingPatch(method: ShippingMethod): Pick<OrderInput, "shipping_method" | "shipping_amount"> {
  return { shipping_method: method, shipping_amount: shippingOptions.find(option => option.value === method)?.amount ?? 0 };
}
export function labelProblem(order: OrderInput): string | null {
  if (order.payment_status === "CANCELLED" || order.shipping_status === "CANCELLED") return "El pedido está cancelado.";
  if (!order.customer_name.trim()) return "Completá el nombre de la clienta.";
  if (order.shipping_method === "PENDING") return "Seleccioná el correo o transporte.";
  if (order.shipping_method !== "PICKUP" && !order.address.trim()) return "Ingresá la dirección o sucursal de entrega.";
  return null;
}
export function canDownload(order: OrderInput) {
  return labelProblem(order) === null;
}

export function groupLiveOrders<T extends { shipping_status: OrderInput["shipping_status"]; saved?: { id: number; shipping_status: OrderInput["shipping_status"] } }>(rows: readonly T[]) {
  const status = (row: T) => row.saved?.shipping_status ?? "PENDING";
  const compare = (a: T, b: T) => (a.saved?.id ?? Number.MAX_SAFE_INTEGER) - (b.saved?.id ?? Number.MAX_SAFE_INTEGER);
  return {
    active: rows.filter(row => status(row) !== "DELIVERED").sort((a, b) =>
      Number(status(a) === "CANCELLED") - Number(status(b) === "CANCELLED") || compare(a, b)),
    delivered: rows.filter(row => status(row) === "DELIVERED").sort(compare),
  };
}
