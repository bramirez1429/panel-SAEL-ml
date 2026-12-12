import type { ReactNode } from "react";
import styles from "../operations/sales-operations.module.css";
import { ShipmentToolbar } from "./shipments-toolbar";
import local from "./shipments-daily.module.css";

/** Cabecera independiente compartida por la vista real y el skeleton inicial. */
export function ShipmentHeader({ children }: { children: ReactNode }) {
  return <section className={styles.panel + " " + local.shipmentsPanel}>
    <header className={styles.heading}>
      <div><span className={styles.eyebrow}>MERCADO LIBRE</span><h2>Envíos</h2>
        <p>Organizá tus despachos según la fecha indicada por Mercado Libre.</p></div>
    </header>
    {children}
  </section>;
}

/** Lista sin recuadro exterior, con un título de jerarquía secundaria. */
export function ShipmentListFrame({ children, busy, count }: {
  children: ReactNode; busy: boolean; count?: number;
}) {
  return (
    <section className={local.listFrame} aria-label="Detalles de envíos" aria-busy={busy}>
      <div className={local.listHeading}>
        <h3>Detalles de envíos</h3>
        {busy ? <span className={local.skeletonTotal} aria-hidden="true" /> :
          count !== undefined ? <small>{count} {count === 1 ? "envío" : "envíos"}</small> : null}
      </div>
      {children}
    </section>
  );
}

/** Reproduce una tarjeta de envío: identificación, plazo, pedido y producto. */
function ShipmentCardSkeleton() {
  return (
    <div className={styles.orderCard + " " + local.shipmentCard} aria-hidden="true">
      <div className={styles.orderTop}>
        <div className={styles.orderIdentity}>
          <span className={local.skeletonIcon} />
          <span className={local.skeletonIdentity} />
        </div>
        <span className={local.skeletonStatus} />
      </div>
      <span className={local.skeletonStatus} />
      <div className={local.deadline}>
        <span className={local.skeletonClock} />
        <span className={local.skeletonDeadline} />
      </div>
      <div className={local.order}>
        <div className={styles.orderTop}>
          <span className={local.skeletonIdentity} />
          <span className={local.skeletonPurchase} />
        </div>
        <div className={styles.line}>
          <span className={local.skeletonPhoto} />
          <div className={local.skeletonText}><span /><span /><span /></div>
        </div>
      </div>
    </div>
  );
}

/** Tres tarjetas animadas para el contenido; no generan consultas ni estados cliente. */
export function ShipmentsSkeleton() {
  return (
    <div className={styles.orderList + " " + local.skeletonCards} role="status" aria-label="Cargando envíos">
      {[0, 1, 2].map(index => <ShipmentCardSkeleton key={index} />)}
    </div>
  );
}

/** Primer fallback SSR: conserva el lugar de las cuatro solapas y del listado. */
export function ShipmentsInitialSkeleton() {
  return (
    <div className={local.content}>
      <ShipmentHeader><ShipmentToolbar day="today" busy /></ShipmentHeader>
      <span className={local.skeletonUpdated} aria-hidden="true" />
      <ShipmentListFrame busy><ShipmentsSkeleton /></ShipmentListFrame>
    </div>
  );
}
