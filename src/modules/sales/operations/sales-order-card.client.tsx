"use client";

import { useState } from "react";
import { Alert, Button, Checkbox, Tag } from "antd";
import { PictureOutlined } from "@ant-design/icons";
import Image from "next/image";
import { useSalesOperations } from "./sales-operations-provider.client";
import { argentinaDate, channelLabel, money, type SaleOrder } from "./sales-operations.model";
import { SaleVariants } from "../presentation/sale-variants.client";
import styles from "./sales-operations.module.css";
import local from "./sales-workspace.module.css";

const orderKey = (order: SaleOrder) => order.channel + ":" + order.orderId;
const statusLabels: Record<SaleOrder["status"], string> = { PENDING: "Pendiente", COMPLETED: "Completada", CANCELLED: "Cancelada" };
const statusColors: Record<SaleOrder["status"], string> = { PENDING: "gold", COMPLETED: "success", CANCELLED: "error" };

/** Conserva la miniatura de cada publicación y su respaldo sin foto. */
function Photo({ src, alt }: Readonly<{ src: string | null; alt: string }>) {
  const [failed, setFailed] = useState(false);
  return <div className={styles.photo}>
    {src?.startsWith("https://") && !failed ? <Image src={src} alt={alt} width={66} height={76} unoptimized
      onError={() => setFailed(true)} className={styles.photoImage} /> : <PictureOutlined aria-label="Sin foto disponible" />}
  </div>;
}

/** Tarjeta independiente; conserva el detalle, los talles y el guardado existente. */
export function OrderCard({ order, initialOpen = false }: Readonly<{ order: SaleOrder; initialOpen?: boolean }>) {
  const { complete } = useSalesOperations();
  const [expanded, setExpanded] = useState(initialOpen);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState(false);
  const [override, setOverride] = useState<boolean | null>(null);
  const checked = override ?? order.status === "COMPLETED";
  const toggle = async (value: boolean) => {
    setSaving(true); setFailure(false); setOverride(value);
    const success = await complete(order, value);
    setOverride(null); setSaving(false);
    if (!success) setFailure(true);
  };
  return <article className={styles.orderCard + " " + local.card} data-status={order.status}>
    <div className={styles.orderTop}>
      <div className={styles.orderIdentity}>
        <Tag className={styles.channelTag} color={order.channel === "MERCADOLIBRE" ? "gold" : "blue"}>{channelLabel(order.channel)}</Tag>
        <strong>Pedido #{order.orderId}</strong>
        {order.unread ? <span className={styles.newLabel}>Nueva</span> : null}
        <small>{argentinaDate(order.soldAt)}</small>
      </div>
      <span className={local.productTag}>{order.lines.length} {order.lines.length === 1 ? "producto" : "productos"}</span>
      <Tag color={statusColors[order.status]}>{statusLabels[order.status]}</Tag>
    </div>
    <div className={styles.orderMain}>
      <div className={styles.productPreview}>
        <Photo key={order.lines[0]?.imageUrl ?? orderKey(order)} src={order.lines[0]?.imageUrl ?? null} alt={order.lines[0]?.productName ?? "Producto"} />
        <div><strong>{order.lines[0]?.productName ?? "Pedido"}</strong>
          <p><span className={local.unitTag}>{order.quantity} {order.quantity === 1 ? "unidad" : "unidades"}</span></p>
          <small>{[order.lines[0]?.color, order.lines[0]?.size, order.lines[0]?.sku].filter(Boolean).join(" · ") || "Sin atributos"}</small>
        </div>
      </div>
      <div className={styles.orderAmount}><span>Importe de productos</span><strong>{money(order.amount, order.currency)}</strong>
        {order.buyer ? <small>{order.buyer}</small> : null}</div>
    </div>
    <div className={styles.orderActions}>
      <Checkbox checked={checked} disabled={saving || order.status === "CANCELLED"} onChange={(event) => void toggle(event.target.checked)}>
        {order.status === "CANCELLED" ? "Pedido cancelado" : saving ? "Guardando..." : checked ? "Preparación completada" : "Marcar como completada"}
      </Checkbox>
      <Button type="link" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
        {expanded ? "Ocultar detalle" : order.lines.length > 1 ? "Ver " + order.lines.length + " productos" : "Ver detalle"}
      </Button>
    </div>
    {failure ? <Alert type="error" showIcon title="No se pudo guardar el estado. Reintentá." /> : null}
    {expanded ? <div className={styles.orderDetails + " " + local.details}>
      <div className={styles.detailFacts}>
        <span>Comprador: <strong>{order.buyer ?? "Sin dato"}</strong></span>
        <span>Pago: <strong>{order.status === "CANCELLED" ? "Pedido cancelado" : "Pagado"}</strong></span>
        <span>Envío: <strong>{order.shippingStatus ?? "Sin dato"}</strong></span>
        {order.completedAt ? <span>Completada: <strong>{argentinaDate(order.completedAt)}</strong></span> : null}
      </div>
      {order.lines.map((line) => <div className={styles.line} key={line.id}>
        <Photo key={line.imageUrl ?? line.id} src={line.imageUrl} alt={line.productName} />
        <div className={styles.lineInfo}><strong>{line.productName}</strong>
          <small>{[line.color, line.size].filter(Boolean).join(" · ") || "Sin atributos"}</small>
          <small>SKU: {line.sku ?? "Sin SKU"}</small>
          <span className={local.unitTag}>{line.quantity} {line.quantity === 1 ? "unidad" : "unidades"}</span>
          <small>Precio unitario: {money(line.unitPrice, order.currency)}</small>
          {order.status !== "CANCELLED" ? <SaleVariants saleId={line.id} /> : null}
        </div>
      </div>)}
    </div> : null}
  </article>;
}

