import Link from "next/link";

import { createGetBackendStatusQuery } from "@/modules/backend-status/backend-status.composition.server";
import type { BackendStatus } from "@/modules/backend-status/domain/backend-status.model";
import { BackendStatusView } from "@/modules/backend-status/presentation/backend-status-view";
import { PendingTaskCount } from "@/modules/dashboard-tasks/presentation/dashboard-tasks.client";
import { AppError } from "@/shared/errors/app-error";
import { MotivationCarousel } from "./motivation-carousel.client";
import styles from "./dashboard.module.css";
import { TodaySalesSummary } from "@/modules/sales/operations/today-sales-view.client";
import { ShippingTruckIcon } from "@/shared/ui/dashboard-shell/shipping-truck-icon";

export const dynamic = "force-dynamic";

async function loadBackendStatus(): Promise<BackendStatus | null> {
  try {
    return await createGetBackendStatusQuery().execute();
  } catch (error: unknown) {
    if (error instanceof AppError) return null;
    throw error;
  }
}

export default async function DashboardPage() {
  const backendStatus = await loadBackendStatus();

  return (
    <div className={styles.page} data-dashboard-full-width="true" data-dashboard-overview="true">
      <div className={styles.overview}>
        <TodaySalesSummary />
        <MotivationCarousel />
      </div>
      <div className={styles.lowerGrid}>
        <Link href="/tiktok-live" className={styles.calculatorCard}>
          <span className={styles.calculatorIcon} aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="5" width="14" height="14" rx="3" /><path d="m16 10 6-4v12l-6-4" /></svg></span>
          <span className={styles.calculatorText}>
            <strong>TikTok Live – Ventas directas</strong>
            <span>Registrá pedidos de WhatsApp, calculá envíos y descargá etiquetas térmicas.</span>
          </span>
          <span className={styles.calculatorArrow} aria-hidden="true">→</span>
        </Link>

        <Link href="/precio-de-envios" className={styles.calculatorCard}>
          <span className={styles.calculatorIcon} aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v2m0 8v2" /></svg></span>
          <span className={styles.calculatorText}>
            <strong>Precio de envíos</strong>
            <span>Tarifario de envíos Flex por cordón y localidad.</span>
          </span>
          <span className={styles.calculatorArrow} aria-hidden="true">→</span>
        </Link>

        <Link href="/envios" className={styles.calculatorCard}>
          <span className={styles.calculatorIcon}><ShippingTruckIcon size={24} /></span>
          <span className={styles.calculatorText}>
            <strong>Envíos</strong>
            <span>Consultá los despachos de hoy, mañana, ayer y próximos días.</span>
          </span>
          <span className={styles.calculatorArrow} aria-hidden="true">→</span>
        </Link>

        <section className={styles.backendPanel} aria-label="Tareas pendientes">
          <span className={styles.systemEyebrow}>TAREAS PENDIENTES</span>
          <strong className={styles.taskCount}><PendingTaskCount /></strong>
        </section>

        <aside className={styles.backendPanel} aria-label="Conexión del sistema">
          <span className={styles.systemEyebrow}>ESTADO DEL SISTEMA</span>
          <BackendStatusView status={backendStatus} compact />
        </aside>
      </div>
    </div>
  );
}
