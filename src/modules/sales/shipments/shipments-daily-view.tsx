import Image from "next/image";

import { argentinaDate } from "../operations/sales-operations.model";
import styles from "../operations/sales-operations.module.css";
import { groupDispatchDays } from "./shipments-daily";
import { logisticsLabel, shippingStatus, type Shipment, type ShipmentsData } from "./shipments.model";
import { ShipmentTabs } from "./shipments-tabs.client";
import local from "./shipments-daily.module.css";

type IconName = "calendar" | "clock" | "package" | "refresh";

/** Dibuja iconos livianos y decorativos sin añadir una librería al cliente. */
export function ShipmentIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    calendar: "M8 3v4m8-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1",
    clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18",
    package: "M3 7l9-4 9 4v10l-9 4-9-4V7zm0 0 9 4 9-4m-9 4v10M7.5 5l9 4",
    refresh: "M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-3l2 3M4 15l2 3a8 8 0 0 0 13-3",
  };
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

/** Conserva el plazo tal como fue informado; no inventa una hora si falta. */
function formatDeadline(value: string | null) {
  if (!value) return "Sin plazo informado";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split("-").reverse().join("/");
  return argentinaDate(value) + " hs";
}

/** Muestra cada envío y sus productos sin controles de preparación. */
function ShipmentCard({ shipment }: { shipment: Shipment }) {
  return (
    <article className={styles.orderCard}>
      <div className={styles.orderTop}>
        <div className={styles.orderIdentity}>
          <span className={local.icon}><ShipmentIcon name="package" /></span>
          <strong>{shipment.shipmentId ? "Envío #" + shipment.shipmentId : "Pedido sin envío asociado"}</strong>
          <small>{logisticsLabel(shipment.logistic)}</small>
        </div>
        <span className={local.status}>{shippingStatus(shipment)}</span>
      </div>
      <div className={local.deadline}><ShipmentIcon name="clock" /><span>Despachar hasta <strong>{formatDeadline(shipment.deadline)}</strong></span></div>
      {shipment.orders.map(order => (
        <section key={order.orderId} className={local.order}>
          <div className={styles.orderTop}>
            <strong>Pedido #{order.orderId}</strong>
            {Number.isFinite(Date.parse(order.soldAt)) ? <small>Compra: {argentinaDate(order.soldAt)}</small> : null}
          </div>
          {order.lines.map(line => (
            <div key={line.key} className={styles.line}>
              <div className={styles.photo}>
                {line.imageUrl?.startsWith("https://") ? (
                  <Image src={line.imageUrl} alt={line.title} width={66} height={76} unoptimized className={styles.photoImage} />
                ) : <ShipmentIcon name="package" />}
              </div>
              <div className={styles.lineInfo}>
                <strong>{line.title}</strong>
                <small>{[line.color, line.size, line.sku].filter(Boolean).join(" · ") || "Sin atributos informados"}</small>
                <strong>{line.quantity} {line.quantity === 1 ? "unidad" : "unidades"}</strong>
              </div>
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}

/** Renderiza el estado vacío o las tarjetas del día seleccionado. */
function ShipmentList({ shipments }: { shipments: readonly Shipment[] }) {
  if (!shipments.length) return (
    <div className={local.empty}>
      <span className={local.emptyIcon}><ShipmentIcon name="package" /></span>
      <strong>No hay envíos programados</strong>
      <span>No se informaron despachos para este día.</span>
    </div>
  );
  return <div className={styles.orderList}>{shipments.map(shipment => <ShipmentCard key={shipment.key} shipment={shipment} />)}</div>;
}

/** Skeleton accesible para la consulta inicial y las actualizaciones. */
export function ShipmentsSkeleton() {
  return <div className={local.skeleton} role="status" aria-label="Cargando envíos" aria-busy="true">
    {[0, 1, 2].map(index => <div key={index} className={local.placeholder}><i /><div><i /><i /><i /></div></div>)}
  </div>;
}

/** Prepara las tres listas y conserva los avisos de consultas parciales. */
export function DailyShipments({ data, error, loading = false, reload }: {
  data: ShipmentsData | null; error?: string; loading?: boolean; reload?: () => void;
}) {
  const groups = data ? groupDispatchDays(data.shipments, data.today) : null;
  return (
    <ShipmentTabs todayCount={groups?.today.length} tomorrowCount={groups?.tomorrow.length} yesterdayCount={groups?.yesterday.length}
      today={groups ? <ShipmentList shipments={groups.today} /> : null}
      tomorrow={groups ? <ShipmentList shipments={groups.tomorrow} /> : null}
      yesterday={groups ? <ShipmentList shipments={groups.yesterday} /> : null}
      loading={loading} onReload={reload} skeleton={<ShipmentsSkeleton />}>
      {error ? <p role="alert" className={local.warning}>{error}</p> : null}
      {data?.truncated || data?.unparsed ? <p role="alert" className={local.warning}>Consulta parcial: los totales pueden estar incompletos.</p> : null}
      {groups?.missing ? <p className={local.notice}>{groups.missing} envío(s) sin plazo válido no se pueden asignar a un día.</p> : null}
      {data ? <small className={styles.muted}>Actualizado: {argentinaDate(data.fetchedAt)} · Hora argentina</small> : null}
    </ShipmentTabs>
  );
}
