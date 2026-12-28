import type { ReactNode } from "react";
import Link from "next/link";

import { PageContainer } from "@/shared/ui/page-container/page-container";

import {
  DashboardDesktopNavigation,
  DashboardMobileNavigation,
} from "./dashboard-navigation.client";
import { DashboardHeaderTitle } from "./dashboard-header-title.client";
import { SalesOperationsProvider } from "@/modules/sales/operations/sales-operations-provider.client";
import { TodaySalesProvider } from "@/modules/sales/operations/today-sales-provider.client";
import { TodaySalesNotifications } from "@/modules/sales/operations/today-sales-view.client";
import { ShippingTruckIcon } from "./shipping-truck-icon";
import styles from "./dashboard-shell.module.css";

type DashboardShellProps = Readonly<{
  children: ReactNode;
  logoutAction: () => Promise<void>;
  currentUser?: Readonly<{ name: string | null; email: string }> | null;
}>;

export function getCurrentUserLabel(user: Readonly<{ name: string | null; email: string }>): string {
  return user.name?.trim() || user.email;
}

export function getCurrentUserInitial(user: Readonly<{ name: string | null; email: string }>): string {
  return Array.from(getCurrentUserLabel(user))[0]?.toLocaleUpperCase("es") ?? "?";
}

function Brand() {
  return (
    <>
      <span className={styles.brandMark} aria-hidden="true">
        P
      </span>
      <span className={styles.brandName}>Panel</span>
    </>
  );
}

export function DashboardShell({ children, logoutAction, currentUser }: DashboardShellProps) {
  return (
    <SalesOperationsProvider enabled={Boolean(currentUser)}>
    <TodaySalesProvider enabled={Boolean(currentUser)}>
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link
          className={styles.brand}
          href="/dashboard"
          aria-label="Ir al dashboard"
        >
          <Brand />
        </Link>
        <DashboardDesktopNavigation />
        <form action={logoutAction} className={styles.desktopLogout}>
          <button className={styles.logoutButton} type="submit" aria-label="Cerrar sesión" title="Cerrar sesión">
            <svg
              width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"
              strokeLinejoin="round" aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="m16 17 5-5-5-5M21 12H9" />
            </svg>
            <span className={styles.logoutText}>Cerrar sesión</span>
          </button>
        </form>
      </aside>

      <header className={styles.header}>
        <Link
          className={styles.mobileBrand}
          href="/dashboard"
          aria-label="Ir al dashboard"
        >
          <Brand />
        </Link>
        <DashboardHeaderTitle />
        {currentUser ? (
          <div className={styles.currentUser} aria-label={`Usuario autenticado: ${getCurrentUserLabel(currentUser)}`}>
            <Link href="/envios" className={styles.shippingShortcut} aria-label="Ir a Envíos" title="Envíos">
              <ShippingTruckIcon />
            </Link>
            <Link href="/tareas" className={styles.shippingShortcut} aria-label="Ir a Tareas" title="Tareas">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="3" /><rect x="9" y="2" width="6" height="4" rx="1" fill="white" /><path d="m8 13 3 3 5-6" /></svg>
            </Link>
            <TodaySalesNotifications />
            <span className={styles.currentUserAvatar} aria-hidden="true">{getCurrentUserInitial(currentUser)}</span>
            <span className={styles.currentUserName}>{getCurrentUserLabel(currentUser)}</span>
          </div>
        ) : null}
        <DashboardMobileNavigation logoutAction={logoutAction} />
      </header>

      <div className={styles.content}>
        <PageContainer className={styles.main}>{children}</PageContainer>
      </div>
    </div>
    </TodaySalesProvider>
    </SalesOperationsProvider>
  );
}
