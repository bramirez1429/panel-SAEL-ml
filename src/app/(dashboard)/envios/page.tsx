import { Suspense } from "react";
import { ShipmentsSection } from "@/modules/sales/shipments/shipments-section.server";
import { ShipmentsInitialSkeleton } from "@/modules/sales/shipments/shipments-skeleton";
import styles from "@/modules/sales/operations/sales-operations.module.css";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Transmite la cabecera y las tarjetas con el mismo diseño durante la carga. */
export default function ShipmentsPage() {
  return <main className={styles.workspace} data-dashboard-full-width="true">
    <Suspense fallback={<ShipmentsInitialSkeleton />}>
      <ShipmentsSection />
    </Suspense>
  </main>;
}
