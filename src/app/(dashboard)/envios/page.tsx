import { Suspense } from "react";

import { ShipmentsSection } from "@/modules/sales/shipments/shipments-section.server";
import { ShipmentsInitialSkeleton } from "@/modules/sales/shipments/shipments-skeleton";
import styles from "@/modules/sales/operations/sales-operations.module.css";
import local from "@/modules/sales/shipments/shipments-daily.module.css";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Presenta el marco de la página y transmite el contenido cuando está listo. */
export default function ShipmentsPage() {
  return (
    <main className={styles.workspace} data-dashboard-full-width="true">
      <section className={styles.panel + " " + local.shipmentsPanel}>
        <header className={styles.heading}>
          <div>
            <span className={styles.eyebrow}>MERCADO LIBRE</span>
            <h2>Envíos</h2>
            <p>Organizá tus despachos según la fecha indicada por Mercado Libre.</p>
          </div>
        </header>
        <Suspense fallback={<ShipmentsInitialSkeleton />}>
          <ShipmentsSection />
        </Suspense>
      </section>
    </main>
  );
}
