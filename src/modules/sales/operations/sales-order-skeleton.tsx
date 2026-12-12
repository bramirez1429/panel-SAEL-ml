import styles from "./sales-operations.module.css";
import local from "./sales-workspace.module.css";

/** Tres tarjetas de carga con la misma estructura del listado de ventas. */
export function SalesOrderSkeleton() {
  return <div className={styles.orderList} role="status" aria-label="Cargando ventas">
    {[0, 1, 2].map(index => <div key={index} className={styles.orderCard + " " + local.card} aria-hidden="true">
      <div className={styles.orderTop}><span className={local.skeletonTitle} /><span className={local.skeletonTag} /></div>
      <div className={styles.orderMain}>
        <div className={styles.productPreview}><span className={local.skeletonPhoto} /><div className={local.skeletonText}><span /><span /><span /></div></div>
        <span className={local.skeletonTitle} />
      </div>
      <div className={styles.orderActions}><span className={local.skeletonTitle} /><span className={local.skeletonTag} /></div>
    </div>)}
  </div>;
}
