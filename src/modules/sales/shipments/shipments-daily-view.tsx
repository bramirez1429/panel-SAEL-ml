import { ShipmentPhoto } from "./shipment-photo.client";
import { ShipmentCustomer } from "./shipment-customer.client";
import styles from "../operations/sales-operations.module.css";
import { countFlexToDispatch, groupDispatchDays, groupUpcomingShipments, isLateShipment } from "./shipments-daily";
import { isShipmentInTransit, logisticsLabel, preparationStatus, shippingStatus, type Shipment, type ShipmentsData } from "./shipments.model";
import { ShipmentTabs } from "./shipments-tabs.client";
import { ShipmentsSkeleton } from "./shipments-skeleton";
import { TodayPreparationTabs, ShipmentPreparationProvider, ShipmentPreparationStatus, ShipmentPreparationCheck } from "./shipment-preparation.client";
import local from "./shipments-daily.module.css";
import { preparationUnitKeys } from "./shipment-preparation.model";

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

/** Formatea las fechas con reloj de 24 horas en Argentina. */
function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short", hourCycle: "h23" }).format(new Date(value));
}

/** Conserva el plazo tal como fue informado; no inventa una hora si falta. */
function formatDeadline(value: string | null) {
  if (!value) return "Sin plazo informado";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split("-").reverse().join("/");
  return formatDate(value) + " hs";
}

function preparationOrders(shipment: Shipment) {
  return shipment.orders.filter(order => !order.cancelled).map(order => ({ orderId: order.orderId, completedAt: order.completedAt, unitKeys: order.lines.flatMap(preparationUnitKeys) }));
}

/** Muestra el envío y los controles internos de preparación de pedidos activos. */
function ShipmentCard({ shipment, now, preparationUnavailable, allowPreparation = false }: { shipment: Shipment; now: string; preparationUnavailable: boolean; allowPreparation?: boolean }) {
  const late = isLateShipment(shipment, now);
  const transit = isShipmentInTransit(shipment);
  const cancelled = preparationStatus(shipment) === "CANCELLED";
  const state = cancelled ? "cancelled" : shipment.status === "delivered" ? "delivered" : transit ? "transit" : late ? "late" : "pending";
  const dispatchedAt = shipment.dispatchedAt && Number.isFinite(Date.parse(shipment.dispatchedAt)) ? shipment.dispatchedAt : null;
  const isFlex = shipment.logistic === "self_service";
  const suffixLength = isFlex ? 4 : 5;
  const shipmentId = shipment.shipmentId;
  const buyerNames = [...new Set(shipment.orders.map(order => order.buyerName?.trim()).filter(Boolean))].join(" / ");
  const buyerNicknames = [...new Set(shipment.orders.map(order => order.buyerNickname?.trim()).filter(Boolean))].join(" / ");
  const canPrepare = allowPreparation && !transit && !cancelled && !["FINISHED", "MANAGED"].includes(shipment.stage) &&
    ["pending", "handling", "ready_to_ship"].includes(shipment.status ?? "") && shipment.logistic !== "fulfillment";
  const activeOrders = preparationOrders(shipment);
  const productCount = shipment.orders.reduce((sum, order) => sum + order.lines.length, 0);
  const products = shipment.orders.map(order => (
        <section key={order.orderId} className={local.order}>
          <div className={styles.orderTop}>
            <strong>Pedido #{order.orderId}</strong>
            {Number.isFinite(Date.parse(order.soldAt)) ? <small>Compra: {formatDate(order.soldAt)}</small> : null}
          </div>
          {order.lines.map(line => (
            <div key={line.key} className={styles.line}>
              <ShipmentPhoto key={line.key + ":" + (line.imageUrl ?? "")} src={line.imageUrl} title={line.title}
                itemId={line.itemId} variationId={line.variationId} />
              <div className={styles.lineInfo}>
                <strong>{line.title}</strong>
                <small>{[line.color, line.size, line.sku].filter(Boolean).join(" · ") || "Sin atributos informados"}</small>
                <span className={local.unitTag}>{line.quantity} {line.quantity === 1 ? "unidad" : "unidades"}</span>
                {canPrepare && !order.cancelled ? <ShipmentPreparationCheck order={{ orderId: order.orderId, completedAt: order.completedAt, unitKeys: order.lines.flatMap(preparationUnitKeys) }} units={preparationUnitKeys(line)} disabled={preparationUnavailable} /> : null}
              </div>
            </div>
          ))}
        </section>
      ));
  return (
    <article className={styles.orderCard + " " + local.shipmentCard} data-late={late}>
      <div className={styles.orderTop}>
        <div className={styles.orderIdentity}>
          <span className={local.icon}><ShipmentIcon name="package" /></span>
          {shipmentId ? <strong className={local.shipmentNumber} data-flex={isFlex}>Envío #{shipmentId.slice(0, -suffixLength)}<span className={local.shipmentSuffix}>{shipmentId.slice(-suffixLength)}</span></strong> : <strong>Pedido sin envío asociado</strong>}
          {isFlex ? <span className={local.flexTag}>Envío Flex</span> : <small>{logisticsLabel(shipment.logistic)}</small>}
        </div>
        <span className={local.status} data-state={state} data-late={late}><span className={local.statusDot} aria-hidden="true" />{late ? "Despacho atrasado" : shippingStatus(shipment)}</span>
      </div>
      <ShipmentCustomer key={shipment.key + ":" + now} buyerName={buyerNames} buyerNickname={buyerNicknames} recipientName={shipment.recipientName ?? null} orderId={shipment.orders[0]?.orderId ?? null} />
      <div className={local.productMeta}><span className={local.productTag}>{productCount} {productCount === 1 ? "producto" : "productos"}</span></div>
      <div className={local.deadline} data-late={late} data-state={state}><ShipmentIcon name="clock" /><span>{transit || state === "delivered" ? dispatchedAt ? <>Despachado: <strong>{formatDeadline(dispatchedAt)}</strong></> : "Despacho confirmado por Mercado Libre" : <>Despachar hasta <strong>{formatDeadline(shipment.deadline)}</strong></>}</span></div>
      {canPrepare && !preparationUnavailable ? <ShipmentPreparationStatus orders={activeOrders} /> : null}
      {productCount > 1 ? <details className={local.productDisclosure}>
        <summary><span className={local.showProducts}>Ver {productCount} productos</span><span className={local.hideProducts}>Ocultar productos</span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m6 9 6 6 6-6" /></svg></summary>
        <div className={local.productList}>{products}</div>
      </details> : <div className={local.productList}>{products}</div>}
    </article>
  );
}

/** Renderiza el estado vacío o las tarjetas del día seleccionado. */
function ShipmentList({ shipments, now, preparationUnavailable, allowPreparation = false }: { shipments: readonly Shipment[]; now: string; preparationUnavailable: boolean; allowPreparation?: boolean }) {
  if (allowPreparation) {
    return <TodayPreparationTabs entries={shipments.map(shipment => ({
      key: shipment.key,
      orders: preparationOrders(shipment),
      closed: isShipmentInTransit(shipment) || shipment.stage === "FINISHED" ||
        preparationStatus(shipment) === "CANCELLED" || shipment.status === "delivered",
      card: <ShipmentCard shipment={shipment} now={now} preparationUnavailable={preparationUnavailable} allowPreparation />,
    }))} />;
  }
  if (!shipments.length) return (
    <div className={local.empty}>
      <span className={local.emptyIcon}><ShipmentIcon name="package" /></span>
      <strong>No hay envíos programados</strong>
      <span>No se informaron despachos para este día.</span>
    </div>
  );
  return <div className={styles.orderList}>{shipments.map(shipment => <ShipmentCard key={shipment.key} shipment={shipment} now={now} preparationUnavailable={preparationUnavailable} />)}</div>;
}

/** Presenta los próximos envíos con un divisor por día, sin duplicar mañana. */
function UpcomingShipments({ shipments, now, preparationUnavailable }: { shipments: readonly Shipment[]; now: string; preparationUnavailable: boolean }) {
  if (!shipments.length) return <ShipmentList shipments={shipments} now={now} preparationUnavailable={preparationUnavailable} />;
  return <div className={local.futureGroups}>{groupUpcomingShipments(shipments).map(([day, group]) => (
    <section key={day} className={local.futureGroup}>
      <h3 className={local.dateDivider}><ShipmentIcon name="calendar" />{new Intl.DateTimeFormat("es-AR", { dateStyle: "full", timeZone: "UTC" }).format(new Date(day + "T12:00:00Z"))}<small>{group.length} envío(s)</small></h3>
      <ShipmentList shipments={group} now={now} preparationUnavailable={preparationUnavailable} />
    </section>
  ))}</div>;
}

/** Prepara las cuatro listas y conserva los avisos de consultas parciales. */
export function DailyShipments({ data, error, loading = false, reload }: {
  data: ShipmentsData | null; error?: string; loading?: boolean; reload?: (silent?: boolean) => void;
}) {
  const groups = data ? groupDispatchDays(data.shipments, data.today) : null;
  return (
    <ShipmentPreparationProvider snapshot={data?.fetchedAt ?? ""}>
    <ShipmentTabs flexCount={groups ? countFlexToDispatch(groups.today) : undefined} flexPartial={Boolean(data?.truncated || data?.unparsed || groups?.missing.length)} todayCount={groups?.today.length} tomorrowCount={groups?.tomorrow.length} yesterdayCount={groups?.yesterday.length} upcomingCount={groups?.upcoming.length}
      today={groups ? <ShipmentList shipments={groups.today} now={data!.fetchedAt} preparationUnavailable={Boolean(data?.preparationUnavailable)} allowPreparation /> : null}
      tomorrow={groups ? <ShipmentList shipments={groups.tomorrow} now={data!.fetchedAt} preparationUnavailable={Boolean(data?.preparationUnavailable)} /> : null}
      yesterday={groups ? <ShipmentList shipments={groups.yesterday} now={data!.fetchedAt} preparationUnavailable={Boolean(data?.preparationUnavailable)} /> : null}
      upcoming={groups ? <UpcomingShipments shipments={groups.upcoming} now={data!.fetchedAt} preparationUnavailable={Boolean(data?.preparationUnavailable)} /> : null}
      loading={loading} onReload={reload} skeleton={<ShipmentsSkeleton />}>
      {error ? <p role="alert" className={local.warning}>{error}</p> : null}
      {data?.preparationUnavailable ? <p role="alert" className={local.warning}>No se pudo consultar la preparación guardada. Los checks están deshabilitados.</p> : null}
      {data?.truncated || data?.unparsed || groups?.missing.length ? <details className={local.warning}>
        <summary>Mercado Libre: consulta incompleta</summary>
        {data?.truncated ? <p>Se alcanzó el límite de pedidos de la consulta.</p> : null}
        {data?.unparsed ? <p>{data.unparsed} pedido(s) con datos no interpretables.</p> : null}
        {groups?.missing.length ? <><p>{groups.missing.length} envío(s) sin fecha de despacho verificable:</p><ul>{groups.missing.map(s => <li key={s.key}>{s.shipmentId ? "Envío #" + s.shipmentId : "Pedido #" + (s.orders[0]?.orderId ?? "—")}: {s.issue ?? "Mercado Libre no devolvió el plazo"}</li>)}</ul></> : null}
      </details> : null}
      {data ? <small className={local.updated}>Actualizado: {formatDate(data.fetchedAt)} hs · Hora argentina</small> : null}
    </ShipmentTabs>
    </ShipmentPreparationProvider>
  );
}
